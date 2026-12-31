import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { serverEnv } from "@/config/env";

export type UploadFolder = "products" | "banners" | "categories";
export const ALLOWED_FORMATS = "jpg,jpeg,png,webp";

function configured() {
  const env = serverEnv();
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return cloudinary;
}

/** Signed upload params: the browser uploads directly and never sees the API secret.
 *  folder and allowed_formats are part of the signature, so they cannot be altered. */
export function signUpload(folder: UploadFolder | `reviews/${string}`) {
  const env = serverEnv();
  const timestamp = Math.round(Date.now() / 1000);
  const signature = configured().utils.api_sign_request(
    { allowed_formats: ALLOWED_FORMATS, folder, timestamp },
    env.CLOUDINARY_API_SECRET,
  );
  return {
    signature,
    timestamp,
    folder,
    allowedFormats: ALLOWED_FORMATS,
    apiKey: env.CLOUDINARY_API_KEY,
    cloudName: env.CLOUDINARY_CLOUD_NAME,
  };
}

export async function deleteImage(publicId: string) {
  return configured().uploader.destroy(publicId, { invalidate: true });
}

export const cloudImagePrefix = () => `https://res.cloudinary.com/${serverEnv().CLOUDINARY_CLOUD_NAME}/`;
