export function createGmailComposeUrl(email, subject) {
  const query = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: email,
  });
  if (subject) query.set('su', subject);
  return `https://mail.google.com/mail/?${query.toString()}`;
}
