# Bloxels 3D Importer

Chrome/Edge Manifest V3 extension. Converts local **OBJ**, **STL** and binary **GLB** triangle meshes into a MagicaVoxel **.vox** file, with a simple interactive voxel preview.

## Install (Chrome / Edge)
1. Download or clone this repository.
2. Open `chrome://extensions` (Edge: `edge://extensions`).
3. Enable **Developer mode**.
4. Choose **Load unpacked** and select the project folder.
5. Click the extension icon, choose a model, then press **Вокселизировать** and **Экспорт .VOX**.

## Notes
- Default grid is 64³; 32³ is available for quicker conversion.
- Processing is local in the browser. Files are not uploaded.
- GLB support currently reads embedded binary geometry and triangle primitives; external glTF files, animation, skinning and complex scene transforms are not handled.
- The converter samples triangle surfaces and fills enclosed regions. Open or non-manifold meshes may produce imperfect results.
- **Bloxels compatibility is not guaranteed.** This extension exports MagicaVoxel VOX; import it into Bloxels only if the editor's current importer accepts this format.

## Files
- `manifest.json` — extension manifest
- `popup.html`, `style.css`, `popup.js` — interface and preview
- `converter.js` — OBJ/STL/GLB parsing, voxelization and VOX writer

## License
MIT