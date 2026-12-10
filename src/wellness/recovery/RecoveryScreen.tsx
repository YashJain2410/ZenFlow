import { useAppContext } from '../../context/AppContext';
import { TherapyScreen } from '../../screens/TherapyScreen';
import { LegacySection } from '../LegacySection';
import { ExposureWizard } from './ExposureWizard';
import { Journal } from './Journal';
import { Progress } from './Progress';

export function RecoveryScreen() {
  const { accountId } = useAppContext();
  return (
    <section className="space-y-5">
      <h1 className="text-3xl font-bold">Recovery</h1>
      <Journal accountId={accountId} />
      <ExposureWizard accountId={accountId} />
      <Progress accountId={accountId} />
      <LegacySection title="Earlier ZenFlow diary and exposure entries">
        <TherapyScreen readOnly />
      </LegacySection>
    </section>
  );
}
