const { execFile } = require("child_process");
const fs = require("fs");
const path = require("path");
const pool = require("../db/psql"); // Importing database pool

// Every handler here runs behind requireAuth, so req.userID is the verified Firebase uid.

// Uploads are stored under a name the server generates (Date.now() + extension, see
// fileRoutes.js). Anything else in a request is rejected before it reaches the disk.
const STORED_PDF_NAME = /^[0-9]+\.pdf$/;

// The client-supplied original filename ends up in a download name and a header, so
// keep it to safe characters.
const safeName = (name) =>
  path.basename(name || "file").replace(/[^A-Za-z0-9._ -]/g, "_");

const uploadFile = async (req, res) => {
  const userID = req.userID;
  if (!req.file) {
    return res.status(400).send("No file uploaded.");
  }

  try {
    const modFilePath = "backend/" + req.file.path;
    const result = await pool.query(
      "INSERT INTO files (userID, filename, filepath, mod_filepath) VALUES ($1, $2, $3, $4) RETURNING id",
      [userID, req.file.originalname, req.file.path, modFilePath],
    );
    res.status(200).send({
      fileName: req.file.originalname,
      message: "File uploaded successfully.",
      id: result.rows[0].id,
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error saving file metadata to the database.");
  }
};

const getAllFiles = async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, userID, filename, filepath, last_modified, tag FROM files WHERE userID = $1",
      [req.userID],
    );
    res.status(200).json(result.rows);
  } catch (error) {
    res.status(500).json({ error: "Database query failed" });
  }
};

const deleteFile = async (req, res) => {
  const fileId = req.params.id;
  try {
    // Scoped to the caller: another user's file id behaves as if it doesn't exist.
    const result = await pool.query(
      "DELETE FROM files WHERE id = $1 AND userID = $2 RETURNING filepath",
      [fileId, req.userID],
    );

    if (result.rows.length === 0) {
      return res.status(404).send(`File with ID ${fileId} not found`);
    }

    const filePath = result.rows[0].filepath;
    fs.unlink(filePath, (err) => {
      if (err) {
        return res.status(500).send(`Error deleting file: ${err.message}`);
      }
      res.status(200).send(`File with ID ${fileId} deleted successfully`);
    });
  } catch (err) {
    console.error("Error deleting file:", err);
    res.status(500).send("Error deleting file");
  }
};

const editFile = async (req, res) => {
  const fileName = req.query.filePath;

  // Only a bare stored name such as "1733913722819.pdf": no directories, no "..".
  if (typeof fileName !== "string" || !STORED_PDF_NAME.test(fileName)) {
    return res.status(400).send("Invalid file name");
  }

  try {
    // The name must belong to one of the caller's own files. It is digits and ".pdf"
    // only, so it is safe inside the LIKE pattern.
    const owned = await pool.query(
      "SELECT 1 FROM files WHERE userID = $1 AND (filepath = $2 OR filepath LIKE $3)",
      [req.userID, fileName, `%/${fileName}`],
    );
    if (owned.rows.length === 0) {
      return res.status(404).send("File not found");
    }

    const parentPath = path.dirname(__dirname);
    const uploadsDir = path.resolve(
      parentPath,
      process.env.STORAGE_PATH,
      "uploads",
    );
    const fullFilePath = path.resolve(uploadsDir, fileName);

    // Belt and braces: the resolved path must still be inside the uploads folder.
    if (!fullFilePath.startsWith(uploadsDir + path.sep)) {
      return res.status(400).send("Invalid file name");
    }

    res.sendFile(fullFilePath, (err) => {
      if (err) {
        console.error("Error sending file:", err);
        res.status(404).send("File not found");
      }
    });
  } catch (err) {
    console.error("Error looking up file:", err);
    res.status(500).send("Error fetching file");
  }
};

const convertToPdf = async (req, res) => {
  const { fileId } = req.query;

  if (!fileId) {
    return res.status(400).send("File ID is required");
  }

  try {
    // Retrieve file path from database, only if the caller owns it
    const result = await pool.query(
      "SELECT filepath, filename FROM files WHERE id = $1 AND userID = $2",
      [fileId, req.userID],
    );

    if (result.rows.length === 0) {
      return res.status(404).send("File not found");
    }

    const filePathExt = result.rows[0].filepath;
    const filename = safeName(result.rows[0].filename);
    const storagePath = process.env.STORAGE_PATH;

    const fileNumber = path.basename(filePathExt, ".docx"); //1733913722819
    const parentPath = path.dirname(__dirname);
    const absoluteInputPath = path.join(parentPath, filePathExt);
    const pdfName = `${fileNumber}_${filename}.pdf`;
    const outputDir = path.join(parentPath, storagePath, "wordToPdf");
    const outputPath = path.join(outputDir, pdfName);

    // Ensure the file exists
    if (!fs.existsSync(absoluteInputPath)) {
      return res.status(404).send("Input file not found");
    }

    // execFile passes each argument straight to LibreOffice with no shell, so nothing
    // in a path or filename can be run as a command.
    execFile(
      "libreoffice",
      [
        "--headless",
        "--convert-to",
        "pdf",
        absoluteInputPath,
        "--outdir",
        outputDir,
      ],
      async (error, stdout, stderr) => {
        if (error) {
          console.error(`Error converting file: ${error.message}`);
          return res.status(500).send("Error converting file");
        }

        if (stderr) {
          console.error(`stderr: ${stderr}`);
          return res.status(500).send("Error during conversion");
        }

        try {
          await fs.promises.rename(
            path.join(outputDir, `${fileNumber}.pdf`),
            outputPath,
          );
        } catch (renameErr) {
          console.error("Error renaming converted file:", renameErr);
          return res.status(500).send("Error converting file");
        }

        // Set the Content-Disposition header for download
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${pdfName}"`,
        );
        res.setHeader("Content-Type", "application/pdf");

        // Send the file
        res.sendFile(outputPath, async (err) => {
          if (err) {
            console.error("Error sending file:", err);
            res.status(500).send("Error sending the file");
          } else {
            try {
              // Delete the database record
              await pool.query(
                "DELETE FROM files WHERE id = $1 AND userID = $2",
                [fileId, req.userID],
              );

              // Delete the Word file
              fs.unlink(absoluteInputPath, (unlinkErr) => {
                if (unlinkErr) {
                  console.error("Error deleting Word file:", unlinkErr);
                }
              });

              // Delete the PDF file
              fs.unlink(outputPath, (unlinkErr) => {
                if (unlinkErr) {
                  console.error("Error deleting PDF file:", unlinkErr);
                }
              });
            } catch (dbErr) {
              console.error("Error deleting database record:", dbErr);
            }
          }
        });
      },
    );
  } catch (err) {
    console.error("Error fetching file details or converting file:", err);
    res.status(500).send("Error processing the request");
  }
};

module.exports = {
  uploadFile,
  getAllFiles,
  deleteFile,
  editFile,
  convertToPdf,
};
