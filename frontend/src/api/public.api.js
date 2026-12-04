import publicHttp from './publicHttp';

export const publicApi = {
  info: (slug) => publicHttp.get(`/public/${slug}`),
  services: (slug) => publicHttp.get(`/public/${slug}/services`),
  barbers: (slug, serviceIds) =>
    publicHttp.get(`/public/${slug}/barbers`, { params: { serviceIds: serviceIds.join(',') } }),
  availability: (slug, { serviceIds, date, barberId }) =>
    publicHttp.get(`/public/${slug}/availability`, {
      params: { serviceIds: serviceIds.join(','), date, barberId },
    }),
  book: (slug, payload) => publicHttp.post(`/public/${slug}/appointments`, payload),
};