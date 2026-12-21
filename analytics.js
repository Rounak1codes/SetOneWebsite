import {inject} from '@vercel/analytics';

if (process.env.VERCEL_ENV === 'production') {
  inject({
    mode: 'production',
    beforeSend(event) {
      const url = new URL(event.url, location.origin);
      url.search = '';
      url.hash = '';
      url.pathname = url.pathname.replace(/\/index\.html$/, '/');
      return {...event, url: url.href};
    },
  });
}
