import { WaitLoader } from './wait-loader';

/** A page on its way: the hourglass and "Chờ tôi chút thoaiiii". */
export function PageBone() {
  return <WaitLoader label="Đang mở trang" />;
}

/** A writing workspace on its way: the same, filling the workspace. */
export function WorkspaceBone() {
  return <WaitLoader label="Đang mở bài" />;
}
