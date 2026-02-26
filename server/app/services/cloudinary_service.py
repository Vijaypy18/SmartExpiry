"""Cloudinary upload service - stores files in Cloudinary, returns public URL."""
import cloudinary
import cloudinary.uploader
from flask import current_app


def configure_cloudinary():
    """Configure Cloudinary with app config."""
    cloudinary.config(
        cloud_name=current_app.config.get("CLOUDINARY_CLOUD_NAME"),
        api_key=current_app.config.get("CLOUDINARY_API_KEY"),
        api_secret=current_app.config.get("CLOUDINARY_API_SECRET"),
    )


def upload_file(file_storage, folder="store_documents"):
    """
    Upload a file to Cloudinary.
    :param file_storage: Werkzeug FileStorage object from request.files
    :param folder: Cloudinary folder path
    :return: dict with 'url' (secure_url) or raises Exception
    """
    configure_cloudinary()
    if not file_storage or not file_storage.filename:
        raise ValueError("No file provided")
    result = cloudinary.uploader.upload(
        file_storage,
        folder=folder,
        use_filename=True,
        unique_filename=True,
        resource_type="auto",  # auto-detect image, video, raw (PDF)
    )
    return {"url": result.get("secure_url"), "public_id": result.get("public_id")}
