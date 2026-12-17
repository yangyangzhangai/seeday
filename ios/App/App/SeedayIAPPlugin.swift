// DOC-DEPS: docs/MEMBERSHIP_SPEC.md -> api/README.md
import Foundation
import Capacitor
import StoreKit

// Register before Capacitor generates its JS plugin headers.
final class SeedayBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(SeedayIAPPlugin())
    }
}

@objc(SeedayIAP)
public class SeedayIAPPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SeedayIAP"
    public let jsName = "SeedayIAP"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "purchaseProduct", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restorePurchases", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finishTransaction", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "listProducts", returnType: CAPPluginReturnPromise),
    ]
    private var updates: Task<Void, Never>?

    public override func load() {
        super.load()
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                if Task.isCancelled { return }
                guard case .verified(let transaction) = result else { continue }
                await self?.notifyUpdate(transaction)
            }
        }
    }

    deinit { updates?.cancel() }

    @MainActor
    private func notifyUpdate(_ transaction: Transaction) {
        notifyListeners("iapTransactionUpdated", data: Self.payload(transaction))
    }

    private static func payload(_ transaction: Transaction) -> [String: Any] {
        [
            "transactionId": String(transaction.id),
            "originalTransactionId": String(transaction.originalID),
            "productId": transaction.productID,
            "appAccountToken": transaction.appAccountToken?.uuidString.lowercased() ?? "",
            "purchaseDateMs": Int(transaction.purchaseDate.timeIntervalSince1970 * 1000),
        ]
    }

    private static func matchesPlan(_ product: Product, _ plan: String?) -> Bool {
        guard product.type == .autoRenewable, let period = product.subscription?.subscriptionPeriod,
              period.value == 1 else { return false }
        return (plan == "monthly" && period.unit == .month) || (plan == "annual" && period.unit == .year)
    }

    @objc func listProducts(_ call: CAPPluginCall) {
        let ids = [call.getString("monthly"), call.getString("annual")].compactMap { $0 }
        Task {
            do {
                let products = try await Product.products(for: ids)
                var prices = [String: String]()
                for product in products {
                    let plan = product.id == call.getString("monthly") ? "monthly" : "annual"
                    if Self.matchesPlan(product, plan) { prices[plan] = product.displayPrice }
                }
                call.resolve(["prices": prices])
            } catch { call.reject("products_unavailable") }
        }
    }

    @objc func purchaseProduct(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId"),
              let token = UUID(uuidString: call.getString("appAccountToken") ?? "") else {
            call.reject("authentication_required")
            return
        }
        Task {
            do {
                let products = try await Product.products(for: [productId])
                guard let product = products.first, Self.matchesPlan(product, call.getString("plan")) else {
                    call.reject("products_unavailable")
                    return
                }
                let result = try await product.purchase(options: [.appAccountToken(token)])
                Self.resolvePurchase(result, token, call)
            } catch { call.reject("purchase_failed") }
        }
    }

    private static func resolvePurchase(_ result: Product.PurchaseResult, _ token: UUID, _ call: CAPPluginCall) {
        switch result {
        case .success(.verified(let transaction)):
            guard transaction.appAccountToken == token else {
                call.reject("iap_account_mismatch")
                return
            }
            call.resolve(payload(transaction))
        case .success(.unverified(_, _)): call.reject("unverified")
        case .userCancelled: call.reject("purchase_cancelled")
        case .pending: call.reject("purchase_pending")
        @unknown default: call.reject("purchase_failed")
        }
    }

    @objc func restorePurchases(_ call: CAPPluginCall) {
        guard let token = UUID(uuidString: call.getString("appAccountToken") ?? "") else {
            call.reject("authentication_required")
            return
        }
        let sync = call.getBool("sync") ?? false
        Task {
            do {
                if sync { try await AppStore.sync() }
                let transactions = await Self.pendingAndCurrent(token)
                call.resolve(["transactions": transactions.map(Self.payload)])
            } catch { call.reject("restore_failed") }
        }
    }

    private static func pendingAndCurrent(_ token: UUID) async -> [Transaction] {
        var result = [UInt64: Transaction]()
        for await item in Transaction.unfinished {
            guard case .verified(let tx) = item, tx.appAccountToken == token else { continue }
            result[tx.id] = tx
        }
        for await item in Transaction.currentEntitlements {
            guard case .verified(let tx) = item, tx.appAccountToken == token else { continue }
            result[tx.id] = tx
        }
        return result.values.sorted { $0.purchaseDate < $1.purchaseDate }
    }

    // Called only after the backend has verified ownership and persisted delivery.
    @objc func finishTransaction(_ call: CAPPluginCall) {
        guard let token = UUID(uuidString: call.getString("appAccountToken") ?? ""),
              let id = UInt64(call.getString("transactionId") ?? "") else {
            call.reject("invalid_transaction")
            return
        }
        Task {
            for await item in Transaction.unfinished {
                guard case .verified(let tx) = item, tx.id == id else { continue }
                guard tx.appAccountToken == token else { call.reject("iap_account_mismatch"); return }
                await tx.finish()
                break
            }
            call.resolve()
        }
    }
}
