import multer from "multer";

const parseImages = multer({
  storage: multer.memoryStorage(),
  limits: { files: 5, fileSize: 1024 * 1024, fields: 12 },
}).array("images");

function isImage({ buffer, mimetype }) {
  const header = buffer.subarray(0, 12).toString("hex");
  if (mimetype === "image/jpeg") return header.startsWith("ffd8ff");
  if (mimetype === "image/png") return header.startsWith("89504e470d0a1a0a");
  if (mimetype === "image/webp")
    return header.startsWith("52494646") && header.endsWith("57454250");
  return false;
}

export function upload(req, res, next) {
  parseImages(req, res, (error) => {
    if (error instanceof multer.MulterError) return next(error);
    if (error || req.files?.some((file) => !isImage(file))) {
      const message = error
        ? "Malformed multipart request"
        : "Only JPEG, PNG and WebP images are supported";
      return res
        .status(400)
        .json({ success: false, errors: [{ field: "images", message }] });
    }
    next();
  });
}
