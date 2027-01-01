import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: '数据说明与免责声明',
  description: '数据来源、更新机制、审核流程与演示数据声明。',
}

export default function AboutPage() {
  return (
    <div className="space-y-8">
      <header className="rounded-panel border border-surface-border bg-surface-card p-6 sm:p-8">
        <h1 className="text-display font-semibold text-ink-primary">数据说明与免责声明</h1>
        <p className="mt-2 text-body-sm text-ink-secondary">
          totalk.ai 致力于让「评分有依据、数据可溯源」。本页说明本站数据的来源、更新机制与内容性质。
        </p>
      </header>

      <Section title="数据来源">
        <p>
          本站内容与评分原则上来源于公开可查的权威中文大模型评测体系、厂商公开资料与可复现的实测流程。
          每条内容标注来源与数据日期，便于回溯核对。页脚列出我们参考的权威评测机构，可前往其官网查看原始榜单与基准。
        </p>
      </Section>

      <Section title="数据日期与更新机制">
        <p>
          内容条目带有数据日期字段，用于标识该结论所依据信息的时点。评测结论会随模型版本迭代而过时，
          因此请以数据日期判断结论的时效性；过期内容会被标注或下架。
        </p>
      </Section>

      <Section title="内容审核流程">
        <p>
          所有内容遵循「草稿 → 待审 → 发布」的状态机流转，只有发布状态的内容对前台可见。
          AI 生成的种子草稿带有「AI 生成 · 待人工复核」标记，需经人工审核后才可能发布；未发布的草稿前台返回 404，也不进入 sitemap。
        </p>
      </Section>

      <Section title="社区内容与众测口径">
        <p>
          社区评论、回复、话题与提问均遵循「先审后显」：提交后进入待审状态，审核通过才对外公开；
          已发布内容被编辑后回到待审，重新审核通过后才再次显示。管理员可对已公开内容执行隐藏或恢复，
          隐藏与已删除内容均不进入公开列表与计数。
        </p>
        <p className="mt-2">
          助手评分卡中的社区众测区块标注「社区众测 · 非官方评分」，其投票数据独立存放，
          不计入官方评分与榜单，也不用于生成官方评测结论。
        </p>
        <p className="mt-2">
          社区徽章等级由已发布公开贡献数（评论数与话题数）驱动，隐藏、待审与已删除内容不计入；
          个人主页的收藏与关注列表仅本人可见。
        </p>
      </Section>

      <Section title="全站 Agent 与模型接入说明">
        <p>
          totalk.ai 整个网站即评测 Agent：首页首屏、全站导航抽屉与任意内容页均可唤起 Agent，
          由它调用站内已发布知识库、官方评分、横向对比、方法论与社区话题，并附可点击证据卡。
        </p>
        <p className="mt-2">
          模型连接由站长在管理员后台一次配置并全站共享，支持火山引擎方舟订阅（预置 OpenAI 兼容端点与默认模型）
          以及自定义 OpenAI 兼容端点；服务端仅允许 https 或本机开发地址，API Key 在服务端加密存储，
          页面与接口仅返回末 4 位掩码或「是否配置」，不展示完整密钥或密文；匿名访客按 IP 限流，写入类操作仍需登录。
        </p>
        <p className="mt-2">
          未配置或模型不可用时，Agent 自动以站内确定性模式运行，仅给出已发布证据，不臆造数值；
          示例预览与真实评分严格区分。Harness 运行记录按账号独立保存，只用于个人复盘，不计入官方评分、榜单与横向对比矩阵。
        </p>
        <Link
          href="/admin/agent"
          className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-brand-indigo underline hover:text-brand-teal"
        >
          进入管理员共享模型设置
        </Link>
      </Section>

      <Section title="演示数据声明">
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm text-amber-900">
            当前站点部分助手评分与横评文章为演示数据（标注「演示数据」），由 AI 生成用于展示页面与组件形态，
            不代表真实评测结论，不应作为选购决策依据。真实评分将在完成可复现的实测并人工复核后替换发布。
            在真实数据就绪前，相关助手的评分卡显示「待真实评测」空态。
          </p>
        </div>
      </Section>

      <Section title="免责声明">
        <p>
          本站内容仅供参考，不构成购买建议。购物决策请以商家页面、实际成交价与官方信息为准。
          对因使用本站信息产生的任何损失，本站不承担责任。若发现内容错误或过时，欢迎通过权威渠道反馈。
        </p>
      </Section>

      <p className="text-sm text-ink-muted">
        了解评分口径请见{' '}
        <Link href="/methodology" className="inline-flex min-h-11 items-center underline hover:text-brand-indigo">
          评测方法论
        </Link>
        。
      </p>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-section font-semibold text-ink-primary">{title}</h2>
      <div className="text-body-sm leading-relaxed text-ink-secondary">{children}</div>
    </section>
  )
}
