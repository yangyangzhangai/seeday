import UIKit
import Capacitor
import Security

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        DispatchQueue.main.async { [weak self] in
            self?.applyWebViewScrollBehavior()
        }
        excludeWebKitStorageFromBackup()
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        applyWebViewScrollBehavior()
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

    private func applyWebViewScrollBehavior() {
        guard let bridgeVC = findBridgeViewController(from: window?.rootViewController),
              let webView = bridgeVC.bridge?.webView else {
            return
        }

        #if DEBUG
        if #available(iOS 16.4, *) {
            webView.isInspectable = true
        }
        #endif

        let scrollView = webView.scrollView
        scrollView.isScrollEnabled = false
        scrollView.bounces = false
        scrollView.alwaysBounceVertical = false
        scrollView.showsVerticalScrollIndicator = false
        scrollView.showsHorizontalScrollIndicator = false
        scrollView.keyboardDismissMode = .interactive
        if #available(iOS 11.0, *) {
            scrollView.contentInsetAdjustmentBehavior = .never
        }
    }

    private func findBridgeViewController(from root: UIViewController?) -> CAPBridgeViewController? {
        guard let root else { return nil }

        if let bridgeVC = root as? CAPBridgeViewController {
            return bridgeVC
        }

        if let nav = root as? UINavigationController {
            for controller in nav.viewControllers {
                if let match = findBridgeViewController(from: controller) {
                    return match
                }
            }
        }

        if let tab = root as? UITabBarController {
            for controller in tab.viewControllers ?? [] {
                if let match = findBridgeViewController(from: controller) {
                    return match
                }
            }
        }

        if let presented = root.presentedViewController,
           let match = findBridgeViewController(from: presented) {
            return match
        }

        for child in root.children {
            if let match = findBridgeViewController(from: child) {
                return match
            }
        }

        return nil
    }

    // Exclude WKWebView's localStorage from iCloud backup.
    // All user data in these directories is synced to Supabase and recoverable
    // after login, so including it in backups wastes space with no user benefit.
    private func excludeWebKitStorageFromBackup() {
        let manager = FileManager.default
        guard let libraryURL = manager.urls(for: .libraryDirectory, in: .userDomainMask).first else { return }
        setExcludedFromBackup(at: libraryURL.appendingPathComponent("WebKit"))
    }

    private func setExcludedFromBackup(at url: URL) {
        var url = url
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? url.setResourceValues(values)
    }

}


final class SeedayBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(SeedayIAPPlugin())
        bridge?.registerPluginInstance(SeedayImagePicker())
        bridge?.registerPluginInstance(SeedayKeyboardPlugin())
        bridge?.registerPluginInstance(SeedayAuthStoragePlugin())
    }
}

@objc(SeedayAuthStorage)
public class SeedayAuthStoragePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SeedayAuthStorage"
    public let jsName = "SeedayAuthStorage"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise)
    ]

    private func query(for call: CAPPluginCall) -> [String: Any]? {
        guard let key = call.getString("key"), !key.isEmpty else {
            call.reject("missing_storage_key")
            return nil
        }
        return [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: (Bundle.main.bundleIdentifier ?? "com.seeday.app") + ".session",
            kSecAttrAccount as String: key
        ]
    }

    @objc func get(_ call: CAPPluginCall) {
        guard var query = query(for: call) else { return }
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        if status == errSecItemNotFound {
            call.resolve(["value": NSNull()])
        } else if status == errSecSuccess, let data = result as? Data, let value = String(data: data, encoding: .utf8) {
            call.resolve(["value": value])
        } else {
            call.reject("secure_storage_read_failed")
        }
    }

    @objc func set(_ call: CAPPluginCall) {
        guard var query = query(for: call) else { return }
        guard let value = call.getString("value") else {
            call.reject("missing_storage_value")
            return
        }
        let attributes: [String: Any] = [
            kSecValueData as String: Data(value.utf8),
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        ]
        var status = SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
        if status == errSecItemNotFound {
            query.merge(attributes) { _, new in new }
            status = SecItemAdd(query as CFDictionary, nil)
        }
        if status == errSecSuccess { call.resolve() }
        else { call.reject("secure_storage_write_failed") }
    }

    @objc func remove(_ call: CAPPluginCall) {
        guard let query = query(for: call) else { return }
        let status = SecItemDelete(query as CFDictionary)
        if status == errSecSuccess || status == errSecItemNotFound { call.resolve() }
        else { call.reject("secure_storage_delete_failed") }
    }
}

// UIKit keyboard notifications keep the WebView fixed without modifying UIKit classes.
@objc(SeedayKeyboard)
public class SeedayKeyboardPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SeedayKeyboard"
    public let jsName = "SeedayKeyboard"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "hide", returnType: CAPPluginReturnPromise)]

    public override func load() {
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(keyboardFrameChanged(_:)),
                           name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
        center.addObserver(self, selector: #selector(keyboardHidden(_:)),
                           name: UIResponder.keyboardWillHideNotification, object: nil)
    }

    deinit { NotificationCenter.default.removeObserver(self) }

    @objc func hide(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.bridge?.webView?.window?.endEditing(true)
            call.resolve()
        }
    }

    @objc private func keyboardFrameChanged(_ notification: Notification) {
        guard let view = bridge?.webView,
              let window = view.window,
              let frame = notification.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return }
        let overlap = view.bounds.intersection(view.convert(frame, from: window.screen.coordinateSpace))
        let height = !overlap.isNull && overlap.maxY >= view.bounds.maxY - 1 ? overlap.height : 0
        notifyListeners("keyboardHeightChanged", data: ["height": height])
    }

    @objc private func keyboardHidden(_ notification: Notification) {
        notifyListeners("keyboardHeightChanged", data: ["height": 0])
    }
}
