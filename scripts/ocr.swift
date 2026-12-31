// Shows what an iPhone reads in a picture, with the same settings as modules/phone-reader. On a Mac: swift scripts/ocr.swift tests/pictures/chat.png
import Foundation
import ImageIO
import Vision
let url = URL(fileURLWithPath: CommandLine.arguments[1]) as CFURL
let image = CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithURL(url, nil)!, 0, nil)!
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = true
request.recognitionLanguages = ["en-GB", "en-US"]
try VNImageRequestHandler(cgImage: image, orientation: .up).perform([request])
print((request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n"))
