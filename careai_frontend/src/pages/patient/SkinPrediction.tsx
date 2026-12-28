import React from 'react';
import { PageHeader } from '@/components/kit';
import SkinScanner from '@/components/skin/SkinScanner';

const SkinPrediction: React.FC = () => (
  <>
    <PageHeader title="Skin scan" description="A photo of a rash or spot is compared with 23 known skin conditions." />
    <SkinScanner />
  </>
);

export default SkinPrediction;
