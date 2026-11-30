import service from './index'

/** POST /email-booking/query-page — 邮件分页列表 */
export const emailBookingQueryPage = data =>
  service({
    url: '/email-booking/query-page',
    method: 'post',
    data,
  })

/** GET /email-booking/detail — 邮件详情 */
export const emailBookingDetail = emailId =>
  service({
    url: '/email-booking/detail',
    method: 'get',
    params: { emailId },
  })
