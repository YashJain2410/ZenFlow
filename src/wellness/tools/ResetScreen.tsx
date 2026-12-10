import { Button, Card } from '../../components/UI';
import { useAppContext } from '../../context/AppContext';
import { ShadowHero } from '../crisis/ShadowHero';
import { GuidedPractice } from './GuidedPractice';
import { LearningPanel } from './LearningPanel';
import { NumberTrail } from './NumberTrail';
import { ResetGame } from './ResetGame';

export function ResetScreen({ onRelief }: { onRelief: () => void }) {
  const { accountId } = useAppContext();

  return (
    <section className="space-y-5">
      <h1 className="text-3xl font-bold">Mental reset</h1>
      <Button onClick={onRelief}>Open guided breathing</Button>
      <GuidedPractice accountId={accountId} kind="meditation" />
      <GuidedPractice accountId={accountId} kind="practice" />
      <ResetGame accountId={accountId} />
      <NumberTrail accountId={accountId} />
      <ShadowHero accountId={accountId} />
      <LearningPanel accountId={accountId} />
      <Card className="space-y-3">
        <h2 className="text-xl font-bold">Understanding panic</h2>
        <details>
          <summary className="cursor-pointer font-semibold">What is panic?</summary>
          <p className="mt-2 text-sm">Panic can feel like a sudden wave of intense fear. It can come with a racing heart, trembling, dizziness, or changes in breathing. Similar symptoms can have other causes.</p>
        </details>
        <details>
          <summary className="cursor-pointer font-semibold">Why can it happen?</summary>
          <p className="mt-2 text-sm">Your body can respond to fear with a surge of physical sensations. Focusing on those sensations can make them feel stronger, and episodes can also happen when the trigger is unclear.</p>
        </details>
        <details>
          <summary className="cursor-pointer font-semibold">What can I do in the moment?</summary>
          <p className="mt-2 text-sm">Find a safe place to sit if you can. Let your breathing slow comfortably or notice the objects and sounds around you. You can also call someone you trust. Seek urgent care for severe or unusual symptoms.</p>
        </details>
        <a href="https://www.nhs.uk/mental-health/conditions/panic-disorder/" className="text-sm underline" target="_blank" rel="noreferrer">NHS guidance on panic disorder</a>
      </Card>
    </section>
  );
}
