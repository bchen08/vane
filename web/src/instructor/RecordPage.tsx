import { useParams } from 'react-router-dom';
import { ProcessView } from './ProcessView';

/** /sheet/:treeId/record — "Your record": the student's own mirror of the process view, read-only. */
export default function RecordPage() {
  const { treeId = '' } = useParams();
  return <ProcessView key={treeId} treeId={treeId} mode="student" />;
}
