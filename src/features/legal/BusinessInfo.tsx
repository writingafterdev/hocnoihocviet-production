import { BUSINESS } from '@/content/legal';

/** The registered business behind the site (shown in the footer, as the Ministry of Industry and Trade asks). */
export function BusinessInfo({ style }: { style?: React.CSSProperties }) {
  return (
    <address style={{ fontStyle: 'normal', fontSize: 14, lineHeight: 1.7, color: '#5B6170', ...style }}>
      <b style={{ color: "inherit", fontWeight: 600 }}>{BUSINESS.name}</b><br />
      Mã số hộ kinh doanh / Mã số thuế: {BUSINESS.taxCode}. Cấp ngày {BUSINESS.issued} bởi {BUSINESS.issuer}.<br />
      Địa chỉ: {BUSINESS.address}.<br />
      Điện thoại: <a href={`tel:${BUSINESS.phone}`} style={{ color: 'inherit' }}>{BUSINESS.phone}</a> · Email: <a href={`mailto:${BUSINESS.email}`} style={{ color: 'inherit' }}>{BUSINESS.email}</a><br />
      (Thư gửi tới địa chỉ này được chuyển tới email đăng ký kinh doanh: {BUSINESS.registeredEmail})
    </address>
  );
}
