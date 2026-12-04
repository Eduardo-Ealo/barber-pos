import { Spin } from 'antd';

export default function FullScreenSpinner() {
  return (
    <div className="flex h-screen items-center justify-center">
      <Spin size="large" />
    </div>
  );
}