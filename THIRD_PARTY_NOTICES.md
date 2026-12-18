# Third-party notices

CollaborationDraw is an independent editor. It implements its own readers and writers for diagrams.net / draw.io and Excalidraw files. It does not redistribute the upstream editors, their logos, diagram templates, stencil libraries or icon sets. Product names identify supported formats. There is no affiliation or endorsement.

The deployed site includes third-party software and fonts. [Full notices](public/licenses.txt) are generated from the installed packages during the build.

- Three.js, Rough.js, PeerJS, fflate and node-qrcode use the MIT license.
- [iroh-web](https://github.com/daviroo/iroh-web) includes a WebAssembly build of iroh for the optional relay transport. The wrapper is distributed under the MIT license option. See also the [iroh project](https://github.com/n0-computer/iroh).
- [PDF.js](https://github.com/mozilla/pdf.js) is distributed under the Apache License 2.0. The optional document reader uses its own worker, standard fonts, CMaps, ICC profile and image decoders. Their additional notices are included in the generated license file and in the corresponding distribution subdirectories under `pdfjs/`. The application does not load a PDF scripting sandbox.
- Lucide includes ISC and MIT notices.
- DM Sans and Caveat, distributed via Fontsource, use the SIL Open Font License 1.1.

The sample diagrams, process and diagram stencils, and vector illustrations were created for CollaborationDraw. Imported files and their contents remain subject to the rights of their respective owners.
