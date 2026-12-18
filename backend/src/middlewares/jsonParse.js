const jsonParse = (req, res, next) => {
  if (req.is("multipart/form-data")) {
    for (const field of ["price", "sizes"]) {
      if (typeof req.body[field] !== "string") continue;
      try {
        req.body[field] = JSON.parse(req.body[field]);
      } catch {
        return res.status(400).json({
          success: false,
          errors: [{ field, message: "Expected valid JSON" }],
        });
      }
    }
  }
  next();
};

export default jsonParse;
