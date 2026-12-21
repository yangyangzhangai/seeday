// DOC-DEPS: docs/PROJECT_MAP.md -> ios/App/App/Info.plist -> ios/App/App/Base.lproj/Main.storyboard
import UIKit
import Capacitor
import Security

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        excludeWebKitStorageFromBackup()
        return true
    }

    // Keep WebKit storage out of iCloud backups.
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

// UIKit creates the window and SeedayBridgeViewController from the Main storyboard.
final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        guard scene is UIWindowScene else { return }
        self.scene(scene, openURLContexts: connectionOptions.urlContexts)
        for activity in connectionOptions.userActivities {
            self.scene(scene, continue: activity)
        }
        DispatchQueue.main.async { [weak self] in
            self?.applyWebViewScrollBehavior()
        }
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        applyWebViewScrollBehavior()
    }

    func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
        for context in contexts {
            // Capacitor 7 uses its app delegate proxy for appUrlOpen and getLaunchUrl.
            var options: [UIApplication.OpenURLOptionsKey: Any] = [.openInPlace: context.options.openInPlace]
            options[.sourceApplication] = context.options.sourceApplication
            options[.annotation] = context.options.annotation
            _ = ApplicationDelegateProxy.shared.application(.shared, open: context.url, options: options)
        }
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        _ = ApplicationDelegateProxy.shared.application(.shared, continue: userActivity) { _ in }
    }

    private func applyWebViewScrollBehavior() {
        guard let bridgeVC = window?.rootViewController as? CAPBridgeViewController,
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
        scrollView.contentInsetAdjustmentBehavior = .never
    }
}

final class SeedayBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(SeedayIAPPlugin())
        bridge?.registerPluginInstance(SeedayImagePicker())
        bridge?.registerPluginInstance(SeedayKeyboardPlugin())
        bridge?.registerPluginInstance(SeedayNotificationSettingsPlugin())
        bridge?.registerPluginInstance(SeedayAuthStoragePlugin())
    }
}

@objc(SeedayNotificationSettings)
public class SeedayNotificationSettingsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SeedayNotificationSettings"
    public let jsName = "SeedayNotificationSettings"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise)]

    @objc func open(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if #available(iOS 16.0, *), let url = URL(string: UIApplication.openNotificationSettingsURLString) {
                UIApplication.shared.open(url) { opened in
                    if opened { call.resolve() } else { self.openAppSettings(call) }
                }
            } else {
                self.openAppSettings(call)
            }
        }
    }

    private func openAppSettings(_ call: CAPPluginCall) {
        guard let url = URL(string: UIApplication.openSettingsURLString) else {
            call.reject("settings_unavailable")
            return
        }
        UIApplication.shared.open(url) { opened in
            if opened { call.resolve() } else { call.reject("settings_unavailable") }
        }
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
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "hide", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restoreViewport", returnType: CAPPluginReturnPromise)
    ]

    public override func load() {
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(keyboardFrameChanged(_:)),
                           name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
        center.addObserver(self, selector: #selector(keyboardFrameChanged(_:)),
                           name: UIResponder.keyboardDidChangeFrameNotification, object: nil)
        center.addObserver(self, selector: #selector(keyboardHidden(_:)),
                           name: UIResponder.keyboardWillHideNotification, object: nil)
        center.addObserver(self, selector: #selector(keyboardHidden(_:)),
                           name: UIResponder.keyboardDidHideNotification, object: nil)
    }

    deinit { NotificationCenter.default.removeObserver(self) }

    @objc func hide(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.bridge?.webView?.window?.endEditing(true)
            call.resolve()
        }
    }

    // Focus can pan the outer WKWebView even with touch scrolling disabled.
    // Keep Capacitor's delegate and the web content's own scroll positions intact.
    @objc func restoreViewport(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            defer { call.resolve() }
            guard let scroll = self?.bridge?.webView?.scrollView,
                  !scroll.isScrollEnabled, scroll.zoomScale == 1,
                  scroll.contentOffset != .zero else { return }
            scroll.setContentOffset(.zero, animated: false)
        }
    }

    @objc private func keyboardFrameChanged(_ notification: Notification) {
        guard let view = bridge?.webView,
              let window = view.window,
              let frame = notification.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return }
        let overlap = view.bounds.intersection(view.convert(frame, from: window.screen.coordinateSpace))
        let height = !overlap.isNull && overlap.maxY >= view.bounds.maxY - 1 ? overlap.height : 0
        notifyListeners("keyboardHeightChanged", data: ["height": height, "viewHeight": view.bounds.height])
    }

    @objc private func keyboardHidden(_ notification: Notification) {
        notifyListeners("keyboardHeightChanged", data: ["height": 0])
    }
}
