/**
 * 权威中文大模型评测站外链配置。
 * 2026-12-13 实测可达性：4 个 URL 均返回 200。
 * C-Eval 原域名 cevalbenchmark.com 当前不可达，改用其官方 GitHub 仓库。
 */
export interface AuthoritativeSite {
  name: string
  url: string
  description: string
}

export const AUTHORITATIVE_SITES: readonly AuthoritativeSite[] = [
  {
    name: 'OpenCompass 司南',
    url: 'https://opencompass.org.cn',
    description: '上海 AI 实验室开源评测体系，覆盖知识、推理、交互与安全的官方榜单。',
  },
  {
    name: 'SuperCLUE',
    url: 'https://www.superclueai.com',
    description: '中文大模型测评基准，含幻觉控制、精确指令遵循与超长上下文等维度。',
  },
  {
    name: 'C-Eval',
    url: 'https://github.com/hkust-nlp/ceval',
    description: '上海交大、清华等机构构建的中文多学科评测基准（NeurIPS 2023）。',
  },
  {
    name: 'CMMLU',
    url: 'https://github.com/haonan-li/CMMLU',
    description: '中文多任务理解评测基准，覆盖广泛学科与应用场景。',
  },
]
