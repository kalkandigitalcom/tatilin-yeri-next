/* 🛡️ Eski sürüm Server Action hatası.
   Admin sayfası bir deploy'dan ÖNCE açıldıysa tarayıcıdaki eski JS,
   yeni build'de artık olmayan bir Server Action ID'sini çağırır ve
   Next.js "Server Action ... was not found on the server" hatası verir.
   Kalıcı çözüm sayfayı yenilemektir (yeni build'in JS'i yüklenir). */
export function isStaleServerActionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return (
    /Server Action .* was not found on the server/i.test(msg) ||
    /Failed to find Server Action/i.test(msg)
  );
}

/* Hata eski sürümden kaynaklanıyorsa kullanıcıyı bilgilendirip sayfayı
   yeniler ve true döner; değilse hiçbir şey yapmaz, false döner. */
export function reloadIfStaleServerAction(
  err: unknown,
  notify?: (message: string) => void
): boolean {
  if (!isStaleServerActionError(err)) return false;
  notify?.("Site güncellendi, sayfa yenileniyor… Lütfen işlemi tekrar yapın.");
  if (typeof window !== "undefined") {
    window.setTimeout(() => window.location.reload(), 1500);
  }
  return true;
}
