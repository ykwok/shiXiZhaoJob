import type { Notifier } from '../core/ports.js';
import type { Job } from '../core/types.js';

/** 骨架通知器：先打印新岗。计划 6 替换为真实推送（微信服务号/邮件/站内）。 */
export class ConsoleNotifier implements Notifier {
  async notifyNewJobs(jobs: Job[]): Promise<void> {
    for (const j of jobs) {
      console.log(`[新岗] ${j.company} | ${j.title} | ${j.base.join('/')} | ${j.internType} | ${j.applyUrl}`);
    }
  }
}
