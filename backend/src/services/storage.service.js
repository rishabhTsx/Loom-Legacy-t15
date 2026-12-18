import ImageKit, { toFile } from "@imagekit/nodejs";
import { config } from "../config/env.js";

export async function uploadProductImages(files, productTitle, save) {
  if (!files?.length) return save();
  if (!config.IMAGEKIT_PVT_URL) {
    throw new Error("Image storage is not configured");
  }
  const client = new ImageKit({ privateKey: config.IMAGEKIT_PVT_URL });
  const folder = productTitle.replace(/[^a-z0-9_-]+/gi, "-");
  const uploaded = [];
  try {
    for (const file of files) {
      const image = await client.files.upload({
        file: await toFile(file.buffer),
        fileName: file.originalname,
        folder: `/loom_and_legacy/products/${folder}`,
      });
      uploaded.push(image);
    }
    const product = await save(uploaded.map((image) => image.url));
    if (!product) await removeUploads();
    return product;
  } catch (error) {
    // Roll back only the files created for this failed request.
    await removeUploads();
    throw error;
  }
  async function removeUploads() {
    await Promise.allSettled(
      uploaded.map((image) => client.files.delete(image.fileId)),
    );
  }
}
