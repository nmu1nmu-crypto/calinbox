import ExpoModulesCore
import FoundationModels
import ImageIO
import PDFKit
import Vision

/// Reads what a parent shares using only Apple's on-device features. There is deliberately no network code in this module,
/// and Private Cloud Compute is never used.
public class PhoneReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PhoneReader")

    AsyncFunction("aiStatus") { () -> String in
      guard #available(iOS 26.0, *) else { return "none" }
      switch SystemLanguageModel.default.availability {
      case .available: return "ready"
      case .unavailable(.modelNotReady): return "downloading"
      case .unavailable(.appleIntelligenceNotEnabled): return "off"
      case .unavailable: return "none"
      }
    }

    AsyncFunction("ask") { (prompt: String, imageUri: String?) async throws -> String in
      guard #available(iOS 26.0, *) else { throw NotAvailable() }
      let session = LanguageModelSession()
      if #available(iOS 27.0, *), let imageUri, let url = Self.fileURL(imageUri) {
        let response = try await session.respond {
          prompt
          Attachment(imageURL: url)
        }
        return response.content
      }
      return try await session.respond(to: prompt).content
    }

    AsyncFunction("recognizeText") { (uri: String) throws -> String in
      guard let url = Self.fileURL(uri), let image = Self.load(url) else { throw CannotOpen() }
      return try Self.read(image.0, orientation: image.1)
    }

    AsyncFunction("pdfText") { (uri: String) throws -> String in
      guard let url = Self.fileURL(uri), let pdf = PDFDocument(url: url), !pdf.isLocked else { throw CannotOpen() }
      var pages: [String] = []
      for index in 0..<min(pdf.pageCount, 12) {
        guard let page = pdf.page(at: index) else { continue }
        let typed = page.string?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        // A scanned letter has no text of its own, so the page is read as a picture.
        if typed.count > 20 { pages.append(typed); continue }
        let box = page.bounds(for: .mediaBox), scale = min(3, 2400 / max(box.width, box.height, 1))
        let picture = page.thumbnail(of: CGSize(width: box.width * scale, height: box.height * scale), for: .mediaBox)
        if let cg = picture.cgImage { pages.append(try Self.read(cg, orientation: .up)) }
      }
      return pages.joined(separator: "\n\n")
    }
  }

  private static func fileURL(_ uri: String) -> URL? {
    guard let url = URL(string: uri), url.isFileURL else { return uri.hasPrefix("/") ? URL(fileURLWithPath: uri) : nil }
    return url
  }

  private static func load(_ url: URL) -> (CGImage, CGImagePropertyOrientation)? {
    // Large photos are scaled down first, which keeps memory steady and loses nothing readable.
    let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: 3000]
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil), let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
    return (image, .up)
  }

  private static func read(_ image: CGImage, orientation: CGImagePropertyOrientation) throws -> String {
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = true
    request.recognitionLanguages = ["en-GB", "en-US"]
    try VNImageRequestHandler(cgImage: image, orientation: orientation).perform([request])
    return (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
  }
}

internal final class NotAvailable: Exception {
  override var reason: String { "This phone has no built-in AI" }
}
internal final class CannotOpen: Exception {
  override var reason: String { "That file couldn't be opened" }
}
