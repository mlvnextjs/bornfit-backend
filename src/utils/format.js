export const formatTanggal = (date) => {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
};

export const formatTanggalWaktu = (date) => {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false // supaya 24 jam
  }).format(date);
};

export const add7HoursToISO = (isoStr) => {
    const date = new Date(isoStr);
    date.setHours(date.getHours() + 7);
    return date.toISOString();
}

export const formatToWIB = (date) => {
  if (!date) return '';
  const wibDate = new Date(date);
  return wibDate.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
};