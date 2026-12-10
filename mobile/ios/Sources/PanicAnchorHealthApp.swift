import SwiftUI
import UniformTypeIdentifiers

struct WearableFile: FileDocument {
    static var readableContentTypes: [UTType] { [.json] }
    var bytes: Data

    init(bytes: Data) { self.bytes = bytes }

    init(configuration: ReadConfiguration) throws {
        guard let data = configuration.file.regularFileContents else { throw CocoaError(.fileReadCorruptFile) }
        bytes = data
    }

    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: bytes)
    }
}

@main
struct PanicAnchorHealthApp: App {
    var body: some Scene {
        WindowGroup { ExportView() }
    }
}

struct ExportView: View {
    @State private var document: WearableFile?
    @State private var exporting = false
    @State private var busy = false
    @State private var status = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            Text("PanicAnchor Health").font(.largeTitle.bold())
            Text("Save up to 30 days of sleep, resting heart rate, and HRV to a JSON file. Import that file under Daily check-in in PanicAnchor. The exporter does not send data online.")
            Button(busy ? "Preparing export" : "Choose Apple Health data") {
                busy = true
                status = ""
                Task {
                    defer { busy = false }
                    do {
                        let data = try await HealthExporter().prepare()
                        document = WearableFile(bytes: try JSONEncoder().encode(data))
                        exporting = true
                    } catch {
                        status = error.localizedDescription
                    }
                }
            }.buttonStyle(.borderedProminent).disabled(busy)
            if !status.isEmpty { Text(status).font(.callout) }
            Spacer()
        }
        .padding()
        .fileExporter(isPresented: $exporting, document: document, contentType: .json, defaultFilename: "panicanchor-health") { result in
            switch result {
            case .success: status = "File saved. You can now import it in PanicAnchor."
            case .failure(let error): status = error.localizedDescription
            }
            document = nil
        }
    }
}
