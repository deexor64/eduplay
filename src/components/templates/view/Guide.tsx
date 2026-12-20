import Dialog from "@/components/shared/Dialog";
type GuideProps = {
  showGuide: boolean;
  setShowGuide: React.Dispatch<React.SetStateAction<boolean>>;
  resultData: {
    score: {
      baseScore: number;
      maxScore: number;
      summary: string;
    };
  };
};

export default function Guide(props: GuideProps) {
  if (!props.showGuide) return null;
  const close = () => props.setShowGuide(false);
  return (
    <Dialog label="Practice guide" onDismiss={close}>
      <div className="max-w-md p-6 bg-white text-gray-900 text-center">
        <img src="/images/guide.png" alt="" className="mx-auto mb-4 h-48 max-h-[30dvh]" />
        <p className="text-lg">{props.resultData.score.summary}</p>
        <button className="mt-4 rounded-lg bg-blue-700 text-white px-6 py-3" onClick={close}>
          Close
        </button>
      </div>
    </Dialog>
  );
}
