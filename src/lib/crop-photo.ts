import type { Area } from "react-easy-crop";

export async function cropCommitteePhoto(source: string, crop: Area): Promise<File> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = source;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 800;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Photo cropping is unavailable in this browser");
  context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, 800, 800);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Could not crop this photo")), "image/jpeg", 0.9);
  });
  return new File([blob], "committee-portrait.jpg", { type: "image/jpeg" });
}