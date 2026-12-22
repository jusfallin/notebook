export async function attachment(file: File, kind: 'image' | 'audio') {
  if (!file.type.startsWith(kind + '/') || file.type === 'image/svg+xml' || !file.size)
    throw Error('Choose a supported ' + kind + ' file.');
  if (file.size > 16 * 1024 * 1024) throw Error('Choose a file under 16 MB.');
  const raw = await new Promise<string>((ok, fail) => {
    const reader = new FileReader();
    reader.onerror = () => fail(Error('Could not read this file.'));
    reader.onload = () => ok(String(reader.result));
    reader.readAsDataURL(file);
  });
  if (kind === 'audio') {
    if (!document.createElement('audio').canPlayType(file.type)) throw Error('Try an MP3 or WAV file.');
    return raw;
  }
  const image = new Image();
  image.src = raw;
  await image.decode().catch(() => {
    throw Error('Try a JPEG, PNG or WebP photo.');
  });
  const scale = Math.min(1, 1920 / Math.max(image.naturalHeight, image.naturalWidth));
  if (file.type === 'image/gif' || (scale === 1 && file.size < 512000)) return raw;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return raw;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const webp = canvas.toDataURL('image/webp', 0.89);
  return webp.startsWith('data:image/webp') && webp.length < raw.length ? webp : raw;
}
