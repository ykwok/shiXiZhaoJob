import { loadBoardJobs } from '../src/web/board-data';
import { Board } from './Board';

export const dynamic = 'force-dynamic'; // 每次请求取最新（含 env 切换）

export default async function Page() {
  const { jobs, source } = await loadBoardJobs();
  return <Board jobs={jobs} source={source} />;
}
