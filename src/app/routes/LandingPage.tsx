import { ArchitectureSection } from '../../components/marketing/ArchitectureSection';
import { BroadcastFormatsSection } from '../../components/marketing/BroadcastFormatsSection';
import { EnterpriseSection } from '../../components/marketing/EnterpriseSection';
import { FinalCtaAndContactSection } from '../../components/marketing/FinalCtaAndContactSection';
import { HeroSection } from '../../components/marketing/HeroSection';
import { InteractiveDemoSection } from '../../components/marketing/InteractiveDemoSection';
import { ModalitiesSection } from '../../components/marketing/ModalitiesSection';
import { PipelineSection } from '../../components/marketing/PipelineSection';
import { PresentationSection } from '../../components/marketing/PresentationSection';
import { LandingFooter } from '../../components/navigation/LandingFooter';
import { LandingHeader } from '../../components/navigation/LandingHeader';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#090B0E] text-slate-100">
      <LandingHeader />
      <main>
        <HeroSection />
        <PresentationSection />
        <PipelineSection />
        <ModalitiesSection />
        <InteractiveDemoSection />
        <BroadcastFormatsSection />
        <ArchitectureSection />
        <EnterpriseSection />
        <FinalCtaAndContactSection />
      </main>
      <LandingFooter />
    </div>
  );
}
