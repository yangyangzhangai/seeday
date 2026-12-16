import Foundation
import Capacitor
import StoreKit

/// Capacitor bridge plugin for Apple In-App Purchases (StoreKit 2).
/// Exposed to JS as window.Capacitor.Plugins.SeedayIAP
/// Methods: purchaseProduct, restorePurchases
@objc(SeedayIAP)
public class SeedayIAPPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SeedayIAP"
    public let jsName = "SeedayIAP"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "purchaseProduct", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restorePurchases", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unfinishedPurchases", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finishPurchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "productPrices", returnType: CAPPluginReturnPromise),
    ]
    private var transactionUpdatesTask: Task<Void, Never>?

    public override func load() {
        super.load()
        startTransactionUpdatesListenerIfNeeded()
    }

    deinit {
        transactionUpdatesTask?.cancel()
    }

    // MARK: - purchaseProduct

    @objc func purchaseProduct(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId"), !productId.isEmpty else {
            call.reject("Missing productId")
            return
        }

        guard let rawToken = call.getString("appAccountToken"), let token = UUID(uuidString: rawToken) else {
            call.reject("authentication_required")
            return
        }

        Task {
            do {
                let products = try await Product.products(for: [productId])
                guard let product = products.first else {
                    call.reject("Product not found: \(productId)")
                    return
                }

                let result = try await product.purchase(options: [.appAccountToken(token)])
                switch result {
                case .success(let verification):
                    switch verification {
                    case .verified(let transaction):
                        call.resolve(Self.makeTransactionPayload(transaction))
                    case .unverified(_, let error):
                        call.reject("Unverified transaction: \(error.localizedDescription)")
                    }
                case .userCancelled:
                    call.reject("User cancelled purchase")
                case .pending:
                    call.reject("Purchase pending parental approval")
                @unknown default:
                    call.reject("Unknown purchase result")
                }
            } catch {
                call.reject("Purchase error: \(error.localizedDescription)")
            }
        }
    }

    // MARK: - restorePurchases

    @objc func restorePurchases(_ call: CAPPluginCall) {
        guard let rawToken = call.getString("appAccountToken"), let token = UUID(uuidString: rawToken) else {
            call.reject("authentication_required")
            return
        }
        let shouldSync = call.getBool("sync") ?? false
        let productIds = Set(call.getArray("productIds", String.self) ?? [])
        Task {
            if shouldSync {
                do { try await AppStore.sync() }
                catch { call.reject("restore_failed"); return }
            }
            var transactions: [Transaction] = []
            for await result in Transaction.currentEntitlements {
                if case .verified(let transaction) = result, productIds.contains(transaction.productID),
                   transaction.appAccountToken == token || transaction.appAccountToken == nil {
                    transactions.append(transaction)
                }
            }
            let ordered = transactions.sorted {
                let leftMatch = $0.appAccountToken == token
                let rightMatch = $1.appAccountToken == token
                return leftMatch == rightMatch ? $0.purchaseDate > $1.purchaseDate : leftMatch
            }
            call.resolve(["transactions": ordered.map(Self.makeTransactionPayload)])
        }
    }

    @objc func unfinishedPurchases(_ call: CAPPluginCall) {
        guard let token = UUID(uuidString: call.getString("appAccountToken") ?? "") else {
            call.reject("authentication_required")
            return
        }
        Task {
            var transactions: [Transaction] = []
            for await result in Transaction.unfinished {
                if case .verified(let transaction) = result, transaction.appAccountToken == token,
                   transaction.revocationDate == nil, !transaction.isUpgraded,
                   (transaction.expirationDate ?? .distantFuture) > Date() {
                    transactions.append(transaction)
                }
            }
            call.resolve(["transactions": transactions.sorted { $0.purchaseDate > $1.purchaseDate }.map(Self.makeTransactionPayload)])
        }
    }

    @objc func finishPurchase(_ call: CAPPluginCall) {
        guard let token = UUID(uuidString: call.getString("appAccountToken") ?? ""),
              let id = call.getString("transactionId") else {
            call.reject("authentication_required")
            return
        }
        Task {
            for await result in Transaction.unfinished {
                if case .verified(let transaction) = result, String(transaction.id) == id,
                   transaction.appAccountToken == token {
                    await transaction.finish()
                    break
                }
            }
            call.resolve()
        }
    }

    @objc func productPrices(_ call: CAPPluginCall) {
        let ids = call.getArray("productIds", String.self) ?? []
        Task {
            do {
                let products = try await Product.products(for: ids)
                call.resolve(["prices": Dictionary(uniqueKeysWithValues: products.map { ($0.id, $0.displayPrice) })])
            } catch {
                call.reject("iap_client_not_ready")
            }
        }
    }

    // MARK: - Transaction updates

    private func startTransactionUpdatesListenerIfNeeded() {
        guard transactionUpdatesTask == nil else { return }

        transactionUpdatesTask = Task(priority: .background) { [weak self] in
            for await result in Transaction.updates {
                if Task.isCancelled { break }

                switch result {
                case .verified:
                    guard let plugin = self else { break }
                    await plugin.notifyTransactionUpdated()
                case .unverified(_, let error):
                    CAPLog.print("⚡️  SeedayIAP: unverified transaction update: \(error.localizedDescription)")
                }
            }
        }
    }

    @MainActor
    private func notifyTransactionUpdated() {
        notifyListeners("iapTransactionUpdated", data: [:])
    }

    private static func makeTransactionPayload(_ transaction: Transaction) -> [String: Any] {
        [
            "transactionId": String(transaction.id),
            "originalTransactionId": String(transaction.originalID),
            "productId": transaction.productID,
            "purchaseDateMs": Int(transaction.purchaseDate.timeIntervalSince1970 * 1000),
        ]
    }
}
