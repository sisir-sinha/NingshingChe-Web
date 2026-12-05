/** Resize and encode an image locally before sending it to an image host. */
export async function compressImage(file: File): Promise<File> {
  if (file.type === 'image/gif') throw new Error('GIF অ্যানিমেশন সংরক্ষণ করতে ছবি JPG, PNG বা WebP হিসেবে বেছে নিন।');
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error('এই ব্রাউজারে ছবিটি খোলা যায়নি। JPG, PNG বা WebP ব্যবহার করুন।'); }
  try {
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('ছবি কমপ্রেস করা যায়নি।');
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.82));
    if (!blob) throw new Error('ছবি কমপ্রেস করা যায়নি।');
    const ext = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : 'png';
    return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.${ext}`, { type: blob.type });
  } finally { bitmap.close(); }
}
