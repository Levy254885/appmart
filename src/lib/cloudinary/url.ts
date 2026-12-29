const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;

/** Builds an optimised delivery URL (auto format/quality) from a public ID. */
export function cldUrl(publicId: string, width = 600): string | null {
  if (!cloud) return null;
  return `https://res.cloudinary.com/${cloud}/image/upload/f_auto,q_auto,c_fill,ar_1:1,w_${width}/${publicId}`;
}
