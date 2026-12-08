import React from 'react';
import { SectionHeading } from '../../components/SectionHeading';
import { PropertyPriceTool } from './PropertyPriceTool';
import { MarketInsights } from './MarketInsights';

/** Tab "Insight Properti": data harga properti resmi Bank Indonesia. */
export const PropertyInsightPage: React.FC = () => (
  <section id="insight-properti" className="min-h-[70vh] py-10 sm:py-14">
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6">
      <SectionHeading overline="Data resmi Bank Indonesia" title="Insight Properti" />
      <div className="mt-8">
        <PropertyPriceTool />
      </div>
      <div className="mt-4">
        <MarketInsights />
      </div>
    </div>
  </section>
);
