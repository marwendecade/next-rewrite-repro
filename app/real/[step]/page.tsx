import Steps from './steps';

// Reads the path param only. Options live in the query string and are read on the client.
export default async function StepPage({ params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 760, margin: '24px auto', padding: '0 16px' }}>
      <h1 id="step" style={{ margin: '0 0 12px' }}>
        Step {step.toUpperCase()}
      </h1>
      <Steps step={step} />
    </main>
  );
}
