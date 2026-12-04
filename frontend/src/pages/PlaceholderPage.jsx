import { Result } from 'antd';

export default function PlaceholderPage({ title }) {
  return (
    <Result
      status="info"
      title={title}
      subTitle="Este módulo se construye en los siguientes pasos de la Fase 6."
    />
  );
}