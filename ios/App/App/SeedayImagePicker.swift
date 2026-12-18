// DOC-DEPS: LLM.md -> docs/SEEDAY_DEV_SPEC.md -> src/features/chat/README.md
import AVFoundation
import Capacitor
import ImageIO
import PhotosUI
import UniformTypeIdentifiers
import UIKit

@objc(SeedayImagePicker)
public final class SeedayImagePicker: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SeedayImagePicker"
    public let jsName = "SeedayImagePicker"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "pick", returnType: CAPPluginReturnPromise)]
    private var pending: CAPPluginCall?
    private var limit: Int { min(2, max(1, pending?.getInt("limit") ?? 1)) }

    @objc func pick(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.pending == nil, let host = self.bridge?.viewController,
                  host.presentedViewController == nil else { return call.reject("busy") }
            self.pending = call
            let menu = UIAlertController(title: nil, message: nil, preferredStyle: .actionSheet)
            menu.addAction(UIAlertAction(title: call.getString("camera"), style: .default) { _ in self.camera() })
            menu.addAction(UIAlertAction(title: call.getString("photos"), style: .default) { _ in self.photos() })
            menu.addAction(UIAlertAction(title: call.getString("files"), style: .default) { _ in self.files() })
            menu.addAction(UIAlertAction(title: call.getString("cancel"), style: .cancel) { _ in self.finish([]) })
            if let popover = menu.popoverPresentationController {
                popover.sourceView = host.view
                popover.sourceRect = CGRect(x: host.view.bounds.midX, y: host.view.bounds.midY, width: 1, height: 1)
                popover.permittedArrowDirections = []
            }
            host.present(menu, animated: true)
        }
    }

    private func finish(_ images: [String]?, error: String = "image_failed") {
        guard let call = pending else { return }
        pending = nil
        if let images { call.resolve(["images": images]) } else { call.reject(error, error) }
    }

    private func show(_ picker: UIViewController) {
        guard let host = bridge?.viewController else { return finish(nil) }
        picker.modalPresentationStyle = .fullScreen
        if let menu = host.presentedViewController as? UIAlertController {
            menu.dismiss(animated: true) { host.present(picker, animated: true) }
        } else if host.presentedViewController == nil {
            host.present(picker, animated: true)
        } else {
            finish(nil)
        }
    }

    private func camera() {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: presentCamera()
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { granted in
                DispatchQueue.main.async {
                    if granted { self.presentCamera() } else { self.finish(nil, error: "camera_denied") }
                }
            }
        default: finish(nil, error: "camera_denied")
        }
    }

    private func presentCamera() {
        guard UIImagePickerController.isSourceTypeAvailable(.camera) else { return finish(nil) }
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.mediaTypes = [UTType.image.identifier]
        picker.delegate = self
        show(picker)
    }

    private func photos() {
        var options = PHPickerConfiguration()
        options.selectionLimit = limit
        options.filter = .images
        options.selection = .ordered
        let picker = PHPickerViewController(configuration: options)
        picker.delegate = self
        show(picker)
    }

    private func files() {
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.image], asCopy: false)
        picker.allowsMultipleSelection = limit > 1
        picker.delegate = self
        show(picker)
    }

    // Decode only the requested image size. Never forward the source file's GPS/EXIF metadata.
    private static func encode(_ url: URL) -> String? {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: 2048
        ]
        guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
              let thumb = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
        return UIImage(cgImage: thumb).jpegData(compressionQuality: 0.94)?.base64EncodedString()
    }
}

extension SeedayImagePicker: UIImagePickerControllerDelegate, UINavigationControllerDelegate {
    public func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
        picker.dismiss(animated: true) { self.finish([]) }
    }

    public func imagePickerController(_ picker: UIImagePickerController,
                                      didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
        let image = info[.originalImage] as? UIImage
        picker.dismiss(animated: true) {
            guard let image else { return self.finish(nil) }
            DispatchQueue.global(qos: .userInitiated).async {
                let size = CGSize(width: 2048, height: 2048)
                let photo = image.preparingThumbnail(of: size) ?? image
                let data = photo.jpegData(compressionQuality: 0.94)?.base64EncodedString()
                DispatchQueue.main.async { self.finish(data.map { [$0] }) }
            }
        }
    }
}

extension SeedayImagePicker: PHPickerViewControllerDelegate {
    public func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        let selections = Array(results.prefix(limit))
        picker.dismiss(animated: true) { self.load(selections[...], images: []) }
    }

    private func load(_ remaining: ArraySlice<PHPickerResult>, images: [String]) {
        guard let first = remaining.first else { return finish(images) }
        first.itemProvider.loadFileRepresentation(forTypeIdentifier: UTType.image.identifier) { url, _ in
            let value = url.flatMap(Self.encode)
            DispatchQueue.main.async {
                guard let value else { return self.finish(nil) }
                self.load(remaining.dropFirst(), images: images + [value])
            }
        }
    }
}

extension SeedayImagePicker: UIDocumentPickerDelegate {
    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        finish([])
    }

    public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        let selected = Array(urls.prefix(limit))
        DispatchQueue.global(qos: .userInitiated).async {
            let images = selected.compactMap(Self.encode)
            DispatchQueue.main.async { self.finish(images.count == selected.count ? images : nil) }
        }
    }
}
