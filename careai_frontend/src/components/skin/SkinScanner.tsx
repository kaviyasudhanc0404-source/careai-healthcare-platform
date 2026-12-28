import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { shouldConsultDoctor, useSkinPrediction, type PredictionResult } from '@/hooks/useSkinPrediction';
import { AlertCircle, Check, Info, RefreshCw, Stethoscope } from '@/components/icons';
import { NalanMark } from '@/components/brand/Logo';
import { toneClass, type Tone } from '@/components/kit';
import PhotoDrop from '@/components/kit/PhotoDrop';
import { Button } from '@/components/ui/button';

const TIPS = ['Use daylight and keep the photo sharp', 'Hold the phone about a hand away', 'Include some healthy skin around the spot', 'No filters or edits'];

const SEVERITY: Record<string, { tone: Tone; label: string }> = {
  none: { tone: 'good', label: 'Looks harmless' },
  low: { tone: 'good', label: 'Low concern' },
  medium: { tone: 'wait', label: 'Worth a check' },
  high: { tone: 'bad', label: 'See a doctor soon' },
};

/** Upload, scan and result. Used on the patient page and in the home-page dialog. */
const SkinScanner: React.FC = () => {
  const { preview, result, error, isAnalyzing, selectImage, analyze, reset } = useSkinPrediction();

  return (
    <div className="grid gap-5 md:grid-cols-2 lg:gap-8">
      <PhotoDrop
        preview={preview} scanning={isAnalyzing} onFile={selectImage} accept="image/jpeg,image/png"
        title="Show the spot" hint="Drop a JPG or PNG here, up to 10 MB" alt="Your skin" className="aspect-square max-h-[32rem]"
      />

      <div className="flex flex-col justify-center" aria-live="polite">
        {isAnalyzing ? (
          <div className="text-center">
            <NalanMark state="thinking" className="mx-auto h-16 w-16" />
            <p className="shimmer-text mt-6 font-display text-2xl font-semibold">Comparing with 23 skin conditions</p>
          </div>
        ) : result ? <Result result={result} onReset={reset} /> : (
          <>
            <h2 className="text-2xl font-semibold">{preview ? 'Ready to scan?' : 'For a useful result'}</h2>
            {error && <p role="alert" className={cn('mt-4 flex gap-2.5 rounded-tile p-4 text-sm', toneClass.wait)}><AlertCircle className="h-5 w-5 shrink-0" />{error}</p>}
            <ul className="mt-4 space-y-3">
              {TIPS.map((tip) => <li key={tip} className="flex items-center gap-3"><span className="tile h-7 w-7 bg-cobalt-100 text-cobalt-700"><Check className="h-4 w-4" /></span>{tip}</li>)}
            </ul>
            {preview && <Button size="lg" className="mt-7" onClick={analyze}>Scan this photo</Button>}
            <p className="mt-7 text-sm text-muted-foreground">In our tests the right condition was among the top three matches 79% of the time. Only a doctor can diagnose it.</p>
          </>
        )}
      </div>
    </div>
  );
};

const Result: React.FC<{ result: PredictionResult; onReset: () => void }> = ({ result, onReset }) => {
  const { user } = useAuth();
  const { tone, label } = SEVERITY[result.severity] ?? { tone: 'plain' as Tone, label: 'Unclear' };
  return (
    <div className="animate-fade-up space-y-5">
      <div>
        {!result.low_confidence && <span className={cn('inline-block rounded-full px-3 py-1 text-sm font-semibold', toneClass[tone])}>{label}</span>}
        <h2 className="mt-3 text-3xl font-bold">{result.condition}</h2>
        <p className="mt-2 text-muted-foreground">{result.description}</p>
        {result.note && <p className={cn('mt-3 flex gap-2.5 rounded-tile p-4 text-sm', toneClass.wait)}><Info className="h-5 w-5 shrink-0" />{result.note}</p>}
      </div>

      <ul className="space-y-3">
        {!result.low_confidence && <Match name={result.condition} value={result.confidence} strong />}
        {result.alternative_diagnoses?.map((other) => <Match key={other.condition} name={other.condition} value={other.confidence} />)}
      </ul>

      {result.recommendations.length > 0 && (
        <ul className="space-y-2 border-t pt-5 text-[15px]">
          {result.recommendations.map((text) => <li key={text} className="flex gap-2.5"><Check className="mt-0.5 h-5 w-5 shrink-0 text-primary" />{text}</li>)}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">{result.disclaimer}</p>
      <div className="flex flex-wrap gap-2">
        {(result.low_confidence || shouldConsultDoctor(result.severity)) && (
          <Button asChild><Link to={user ? '/patient/doctors?specialization=dermatology' : '/signup'}><Stethoscope />{user ? 'Find a skin doctor' : 'Sign up to see a doctor'}</Link></Button>
        )}
        <Button variant="outline" onClick={onReset}><RefreshCw />Scan another</Button>
      </div>
    </div>
  );
};

const Match: React.FC<{ name: string; value: number; strong?: boolean }> = ({ name, value, strong }) => (
  <li>
    <div className="flex justify-between gap-3 text-sm"><span className={strong ? 'font-semibold' : ''}>{name}</span><span className="tabular-nums text-muted-foreground">{Math.round(value * 100)}%</span></div>
    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"><div className={cn('h-full rounded-full', strong ? 'bg-secondary' : 'bg-aqua-300')} style={{ width: `${value * 100}%` }} /></div>
  </li>
);

export default SkinScanner;
