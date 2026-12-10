import { useParams } from 'react-router-dom';
import { ProcessView } from './ProcessView';

/** /process/:treeId — the instructor's grading page. The view brings its own bar. */
export default function ProcessPage() {
  const { treeId = '' } = useParams();
  return <ProcessView key={treeId} treeId={treeId} mode="instructor" />;
}
