// Local customization, AGPL-3.0-only. Interface language for the Codex workbench.
// Chinese source strings are the keys; English is looked up at render time. Messages from the
// main process (Codex CLI, record reader, research reader) arrive in Chinese and are translated
// here too, by exact text or by the patterns below.
((root)=>{
 const EN={
  // 时间与计时
  '刚刚':'just now','{n} 分钟前':'{n} min ago','{n} 小时前':'{n} h ago','昨天':'yesterday','{n} 天前':'{n} days ago',
  '{s} 秒':'{s}s','{m} 分 {s} 秒':'{m}m {s}s','更早':'Earlier','时间未知':'Time unknown',
  // 运行横幅
  '正在准备本次请求…':'Preparing this request…','输入或选择已变化，旧请求结果不会应用。':'The input or selection changed; the old result will not be applied.',
  '处理中…':'Working…','核对并起草':'Check & draft','正在{phase}…':'{phase}…','已等待 {t}':'Waiting {t}','用时 {t}':'Took {t}',
  '本步骤仍在等待返回。转圈和计时表示请求未结束，不代表服务端已有新进展。':'Still waiting for this step. The spinner and timer only mean the request has not finished, not that the server has made new progress.',
  '准备请求':'Preparing the request','读取最新对话':'Reading the latest chat','核对你的疑问':'Checking your concern','查阅相关资料':'Looking up sources','生成内容':'Generating',
  '本轮已完成':'Run finished','本轮未完成':'Run did not finish','本轮已停止':'Run stopped',
  '低':'Low','中':'Medium','高':'High','推理{level}':'{level} effort','推理 低':'Low effort','推理 中':'Medium effort','推理 高':'High effort',
  // 快捷起草按钮
  '这一行格式不对：“{line}”。请写成“按钮名｜开头”，按钮名最多 16 个字，开头最多 80 个字。':'This line is not in the right format: “{line}”. Write it as “Button｜Opening”; the button name can be up to 16 characters and the opening up to 80.',
  '至少保留一个按钮。':'Keep at least one button.','最多 8 个按钮，请删掉 {n} 个。':'At most 8 buttons; please remove {n}.','已取消起草方向。':'Draft direction cleared.',
  '已保存 {n} 个按钮。':'Saved {n} buttons.','已恢复默认按钮。':'Default buttons restored.',
  // 输入区与草稿
  '{n} / 76000 字符':'{n} / 76000 characters','{n} 字':'{n} chars','{name} · 已保存的资料':'{name} · saved material',
  '从左侧选择一个对话':'Pick a chat on the left','未分组':'Ungrouped',
  '有新进度 · 点此同步':'New progress · click to sync','Codex 里这段对话的记录有更新':'This chat has new records in Codex','记录显示正在进行':'The record shows work in progress',
  '已连接对话':'Chat connected','同步于 {time}':'Synced {time}','使用档案中粘贴的对话资料':'Using chat text pasted into the profile',
  '选择对话后，告诉我你发现了什么。':'Pick a chat, then tell me what you noticed.','生成后显示本次 Token 用量':'Token usage appears after generating',
  '已恢复上次草稿与核对结果；重新起草会先同步最新记录。':'Restored your last draft and review; drafting again syncs the latest records first.',
  '跟随最新输出（包括进行中的进度）':'Follow the latest output (including work in progress)','手动指定／保留当前输出':'Choose manually / keep the current output',
  '最终回复':'Final reply','进度回复':'Progress update',' [已截取]':' [trimmed]',
  // 生成方式与登录
  '未登录':'Not signed in','未配置':'Not set up','检查连接…':'Checking connection…','Codex 已登录':'Codex signed in','Codex 未登录':'Codex not signed in',
  '使用软件配置的 API · 按接口计费':'Uses the API configured in this app · billed by the provider','API 已就绪':'API ready','API 未配置':'API not set up',
  '登录后可选模型':'Sign in to choose a model','尚未启用 API 模型':'No API model enabled yet',
  '复用官方 Codex CLI 的 ChatGPT 登录，额度由订阅与账号状态决定；不会自动切换为 API。':'Reuses the ChatGPT sign-in of the official Codex CLI; limits depend on your subscription and account. It never switches to the API on its own.',
  '使用已启用的 API 模型。':'Uses your enabled API models.',
  'Codex 还没登录：点右上角的生成设置，再点“登录与 API…”完成登录。':'Codex is not signed in: open the generation settings at the top right, then click “Sign-in & API…”.',
  '请先在 API 设置中启用模型。':'Enable a model in the API settings first.','连接异常':'Connection problem','请选择模型':'Choose a model',
  '请等本轮结束后再切换语言。':'Wait for this run to finish before switching the language.','正在检查本机 Codex 登录…':'Checking the local Codex sign-in…',
  '检查失败：{error}':'Check failed: {error}','打开登录失败：{error}':'Could not open sign-in: {error}','API 设置正在初始化，请稍后再试。':'API settings are still loading; try again in a moment.',
  '推理强度已改为“{level}”，下一次请求生效。':'Reasoning effort set to “{level}”; it applies from the next request.',
  '生成方式已变化，请等待模型列表刷新后重试。':'The generation mode changed; wait for the model list to refresh and try again.',
  '请先选择可用的模型（Codex 需先登录，API 需先启用模型）。':'Choose an available model first (sign in for Codex, or enable a model for the API).',
  '请先选择已启用的模型。':'Choose an enabled model first.',
  // 参考来源
  '已关联 {chats} 个对话、{pages} 个网页':'{chats} chats and {pages} web pages linked','关联其他对话或网页资料':'Link other chats or web pages',
  '{title} · 读取于 {time}':'{title} · read {time}',' · 部分记录已截取':' · some records trimmed',
  '已选择 {chats} 个参考对话、{pages} 个网页，生成前读取最新内容。':'{chats} reference chats and {pages} web pages selected; the latest content is read before generating.',
  '当前只使用主对话；可以关联其他对话，补充背景与制作进度。':'Only the main chat is used now; you can link other chats for background and progress.',
  ' · 当前资料提及':' · mentioned in the current material','最多关联 3 个其他对话，请先取消一个。':'You can link up to 3 other chats; unlink one first.',
  '已选 {n} / 3 个参考对话':'{n} / 3 reference chats selected','；输入名称继续缩小范围':'; type a name to narrow down','；没有匹配的本地对话':'; no matching local chats',
  '请每行填写一个 HTTPS 网页链接，最多 4 个。':'Enter one HTTPS link per line, up to 4.',
  '参考来源已保存。点击“核对并起草”读取并综合这些资料。':'Sources saved. Click “Check & draft” to read and combine them.',
  // 结果区
  '检查后复制回原对话':'Review, then copy back to the chat','先接受或修改草稿，再生成完整提示词':'Accept or edit the draft first, then generate the full prompt',
  '这是上一份草稿的结果。返回修改草稿并重新生成后再复制。':'This result comes from an earlier draft. Go back, edit the draft and generate again before copying.',
  '已保存的完整提示词，双击正文或点“编辑”可以修改。':'Saved full prompt. Double-click the text or click “Edit” to change it.',
  '先在“编辑草稿”中确认要求，再生成完整提示词。':'Confirm your request under “Edit draft” first, then generate the full prompt.',
  '在“编辑草稿”里确认要求，再点击“生成完整提示词”。':'Confirm your request under “Edit draft”, then click “Generate full prompt”.',
  // 导航
  '收起项目导航':'Collapse project navigation','展开项目导航':'Expand project navigation','取消置顶':'Unpin','置顶当前对话':'Pin this chat','取消置顶当前对话':'Unpin this chat',
  '已置顶这段对话，导航最上方可以直接找到。':'Chat pinned; you can find it at the top of the navigation.','已取消置顶。':'Unpinned.',
  'Codex 里这段对话有新进度，点标题下方的“有新进度”即可同步。':'This chat has new progress in Codex; click “New progress” under the title to sync.',
  'Codex 里有新进度，空闲后会自动同步；也可以点标题下方的“有新进度”立即同步。':'There is new progress in Codex; it syncs automatically when idle, or click “New progress” under the title to sync now.',
  '归档':'Archived','无记录':'No record','本机没有这段对话的文字记录，暂时无法读取':'This computer has no text record of this chat, so it cannot be read yet',
  '展开其余 {n} 个对话':'Show {n} more chats','收起':'Collapse','置顶':'Pinned','顶':'P','最近活跃':'Recently active','近':'R',
  '共 {g} 个分组 · {n} 个对话':'{g} groups · {n} chats','没有匹配的对话':'No matching chats',
  '尚无本地对话。请先在 Codex 桌面端打开对话，再点刷新。':'No local chats yet. Open a chat in the Codex desktop app first, then click refresh.',
  '；另有 {n} 个没有本地记录，已隐藏':'; {n} more without a local record are hidden','正在读取 Codex 项目…':'Reading Codex projects…','读取失败：{error}':'Read failed: {error}',
  '正在读取这段对话…':'Reading this chat…','项目路径：{path}':'Project path: {path}',
  '已读取 {n} 条消息。写下你的疑问，或点击“核对并起草”。':'Read {n} messages. Write down your concern, or click “Check & draft”.',
  '已恢复这段对话自己的草稿和结果；聊天记录已同步，重新起草会重新核对。':'Restored this chat’s own draft and result; the chat record is synced, and drafting again re-checks it.',
  // 核对与资料
  '等待核对':'Waiting to check','输入一个疑问，先查看最新聊天中有什么证据，再决定怎样纠正。':'Enter a concern to see what evidence the latest chat holds before deciding how to correct it.',
  '你的消息':'Your message','Codex 进度':'Codex progress','Codex 回复':'Codex reply',
  '尚未查资料；起草前会先核对记录并检索相关正文。':'No sources yet; drafting first checks the record and searches for relevant text.',
  '· {n} 页':'· {n} pages','沿用起草时的资料 · ':'Reusing the sources from drafting · ','复用已读资料 · ':'Reusing sources already read · ',
  '已读取 {n} 页资料，展开查看正文与读取范围':'Read {n} pages; expand to see the text and what was read',
  '未读到相关资料（{reason}），本轮仅依据对话记录与核对结论起草，不引用网页内容。':'No relevant sources were read ({reason}); this run drafts from the chat record and the review only, without citing web pages.',
  '打开链接失败，请复制来源地址。':'Could not open the link; copy the source address instead.','打开链接失败，请复制地址。':'Could not open the link; copy the address instead.',
  '阅读时间：{time} · {how}':'Read at: {time} · {how}','检索词：':'Search queries: ',
  '搜索未返回可用结果，已另行验证官方候选页面。':'Search returned nothing usable; official candidate pages were verified separately.',
  '搜索返回 {n} 项（仅相关且读到正文的来源计入上方）。':'Search returned {n} results (only relevant sources whose text was read are listed above).',
  '另有 {n} 个候选页面未读到相关正文。':'{n} more candidate pages had no relevant text.','未读到：{url} · {error}':'Not read: {url} · {error}',
  '复用资料，未新增核对请求；原用量：':'Reused sources, no new review request; original usage: ','核对与检索 · ':'Review and research · ',
  '记录支持你的疑问':'The record supports your concern','声称已修复 · 仍需复验':'Claimed fixed · needs re-checking','证据不足 · 需要核实':'Not enough evidence · needs checking',
  '文字核对不等于已检查实际画面。':'A text check is not the same as checking the actual result on screen.','没有可用正文':'no usable text','官方文档文字':'Official documentation text',
  '待重新核对':'Needs re-checking','草稿或资料已修改，下次生成将重新匹配知识依据。':'The draft or material changed; the next run will match evidence again.',
  // 同步与读取
  '正在读取这段 Codex 对话的最新本地记录…':'Reading the latest local record of this Codex chat…','正在读取 {n} 个参考对话的最新记录…':'Reading the latest records of {n} reference chats…',
  '参考对话“{title}”读取失败：{error}。请检查或取消关联后重试。':'Could not read the reference chat “{title}”: {error}. Check it or unlink it, then try again.',
  '已自动同步 Codex 里的新进度（{time}），草稿未改动。':'Synced new progress from Codex automatically ({time}); your draft was not changed.',
  '最新本地记录已同步；草稿未改动。':'Latest local record synced; your draft was not changed.','同步失败：{error}':'Sync failed: {error}',
  '请先从项目导航选择一个 Codex 对话。':'Pick a Codex chat from the project navigation first.','Codex 对话':'Codex chat',
  '资料超过 76000 字符，请删减无关内容。':'The material is over 76000 characters; remove what is not relevant.',
  '已开启自动同步：Codex 里有新进度时自动读取最新记录。':'Auto-sync on: new progress in Codex is read automatically.',
  '已关闭自动同步：有新进度时只在标题下方提示。':'Auto-sync off: new progress is only flagged under the title.',
  // 起草
  '· 正在生成…':'· generating…','· 等你确认':'· waiting for you',
  '写下疑问，点击下方“核对并起草”。核对依据会显示在侧栏。':'Write down your concern and click “Check & draft” below. The evidence appears in the side panel.',
  '正在接收建议草稿，已收到 {n} 字…':'Receiving the suggested draft, {n} characters so far…','正在刷新记录并核对你的疑问，可以继续输入…':'Refreshing the record and checking your concern; you can keep typing…',
  '正在读最新对话，帮你接着写…你可以继续输入。':'Reading the latest chat to continue your message… you can keep typing.','本次建议 Token：等待接口返回…':'Suggestion tokens: waiting for the API…',
  '上一请求（建议已过时） · ':'Previous request (suggestion outdated) · ','建议已准备好。在输入框末尾按 Tab 接受，也可继续输入调整方向。':'Suggestion ready. Press Tab at the end of the input to accept it, or keep typing to steer it.',
  '{error}。可点击“核对并起草”重试。':'{error}. Click “Check & draft” to try again.','本轮未完成，请查看上方提示后重试。':'This run did not finish; see the message above and try again.',
  '本轮检索／生成未完成，未提供新建议。':'Research or generation did not finish this run; no new suggestion.','建议生成失败：{error}。可点击“核对并起草”重试。':'Suggestion failed: {error}. Click “Check & draft” to try again.',
  '草稿模型尚未调用；已发生的检索规划用量见“知识依据与来源”。':'The drafting model was not called; research planning usage so far is under “Evidence & sources”.',
  '请先从左侧选择一个 Codex 对话，或在设置里粘贴对话内容。':'Pick a Codex chat on the left first, or paste the chat text in settings.',
  '已恢复上次有资料依据的建议，未重复请求模型。按 Tab 接受。':'Restored the last sourced suggestion without calling the model again. Press Tab to accept.',
  '草稿已填入上方编辑区，可直接修改，再生成完整提示词。':'The draft is in the editor above; edit it, then generate the full prompt.',
  '草稿已填入。按具体情况修改后，点击“生成完整提示词”。':'Draft filled in. Adjust it as needed, then click “Generate full prompt”.',
  '已忽略。继续输入会给出新建议。':'Dismissed. Keep typing for a new suggestion.',
  '建议草稿已准备好，按 Tab 接受后可继续修改。':'Suggested draft ready; press Tab to accept it, then keep editing.',
  '建议草稿已准备好（本轮未读到网页资料，仅依据对话记录）。':'Suggested draft ready (no web sources were read this run; based on the chat record only).','正在处理本轮请求，请稍候。':'Working on this request, please wait.',
  '停顿后自动查资料并建议，也可按 Ctrl+Enter 立即起草。':'Sources and a suggestion come automatically when you pause; press Ctrl+Enter to draft now.',
  '按 Ctrl+Enter 或点击“核对并起草”获取建议。':'Press Ctrl+Enter or click “Check & draft” for a suggestion.','已导入，准备建议。':'Imported; preparing a suggestion.',
  '核对完成，正在等待模型返回建议草稿…':'Check done; waiting for the model’s suggested draft…','正在刷新记录并核对你的疑问…':'Refreshing the record and checking your concern…',
  '已停止本轮起草。':'Drafting stopped.','已停止本轮起草，草稿未改动。':'Drafting stopped; your draft was not changed.',
  '输入已变化，旧记录未应用':'The input changed; the old record was not applied','参考来源已变化，旧记录未应用':'The sources changed; the old record was not applied','草稿已变化':'The draft changed',
  '请先按 Tab 接受草稿，或写下本轮要求，再生成完整提示词。':'Press Tab to accept the draft, or write this round’s request, before generating the full prompt.',
  // 完整提示词
  '写法偏好已保存，下一次起草和生成时生效。':'Writing preferences saved; they apply from the next draft and generation.',
  '已停止生成完整提示词。':'Stopped generating the full prompt.','已停止生成，草稿和之前的结果都保留。':'Generation stopped; your draft and the earlier result are kept.','已停止生成':'Generation stopped',
  '完整提示词 Token：等待接口返回…':'Full prompt tokens: waiting for the API…',
  '正在结合你修改的草稿、项目上下文和具体 Codex 输出，生成完整提示词…':'Combining your edited draft, the project context and the selected Codex output into the full prompt…',
  '正在接收完整提示词，已收到 {n} 字…':'Receiving the full prompt, {n} characters so far…',
  '完整提示词已生成，已结合当前草稿和上下文。检查后复制回 Codex。':'Full prompt ready, built from your draft and the context. Review it, then copy it back to Codex.',
  '完整提示词已生成。检查后即可复制，或按 Ctrl+Enter 复制。':'Full prompt ready. Review it, then copy it, or press Ctrl+Enter to copy.',
  '资料核对完成，正在等待模型返回完整提示词…':'Material checked; waiting for the model’s full prompt…',
  '{error}。返回草稿后可以重新生成。':'{error}. Go back to the draft to generate again.','完整提示词尚未调用；检索规划的用量见“知识依据与来源”。':'The full prompt model was not called; research planning usage is under “Evidence & sources”.',
  '生成失败：{error}':'Generation failed: {error}','完整提示词已复制，可以粘贴回 Codex。':'Full prompt copied; you can paste it into Codex.','已复制':'Copied','复制提示词':'Copy prompt',
  '请按 Ctrl+C 复制选中的提示词。':'Press Ctrl+C to copy the selected prompt.',
  '已打开 Codex 中的这段对话，提示词已填进输入框（未发送），检查后再发送。':'Opened this chat in Codex with the prompt in the input box (not sent). Review it before sending.',
  '已复制，并打开 Codex 中的这段对话；在输入框按 Ctrl+V 粘贴。':'Copied, and opened this chat in Codex; press Ctrl+V in the input box to paste.',
  '已打开 Codex 中的这段对话；提示词较长且未能自动复制，请回到这里按 Ctrl+C 复制。':'Opened this chat in Codex; the prompt is long and could not be copied automatically, so come back here and press Ctrl+C.',
  '打开 Codex 失败：{error}':'Could not open Codex: {error}','。提示词已复制，可手动切换到对应对话粘贴。':'. The prompt is copied; switch to the chat yourself and paste it.',
  // 历史版本
  '手动修改':'Manual edit','当前':'Current','复制':'Copy','这一版已复制。':'This version was copied.','复制失败，请先恢复这一版再复制。':'Copy failed; restore this version first, then copy.','恢复':'Restore',
  '已恢复{when}的版本；恢复前的内容也保存在历史里。':'Restored the version from {when}; what you had before is also kept in history.',
  '已恢复这一版本；恢复前的内容也保存在历史里。':'Restored this version; what you had before is also kept in history.',
  // 档案
  '选择已保存档案':'Choose a saved profile','未命名':'Untitled','返回提示词工作台 · {name}':'Back to Prompt Workbench · {name}','返回提示词工作台':'Back to Prompt Workbench',
  '读取档案失败，原数据未改动。':'Could not read the saved profiles; the original data was not changed.',
  '保存失败：本地存储不可用或已满，请导出备份。':'Save failed: local storage is unavailable or full; export a backup.','档案已保存。':'Profile saved.',
  '放弃未应用的修改并切换档案？':'Discard unapplied changes and switch profiles?','放弃修改并新建？':'Discard changes and create a new one?',
  '删除此档案？不会删除 Codex 对话或项目文件。':'Delete this profile? Codex chats and project files are not deleted.','替换当前对话内容？':'Replace the current chat text?',
  '项目提示词档案.json':'project-prompt-profiles.json','文件太大，请先提取相关内容。':'The file is too large; extract the relevant part first.','对话超过 60000 字符。':'The chat is over 60000 characters.',
  // 静态布局：标题栏与导航
  '提示词工作台':'Prompt Workbench','从当前对话，写好下一句':'Write the next message from the current chat','只显示有本地记录的对话':'Only chats with a local record','显示归档对话':'Show archived chats',
  '选择一段对话':'Pick a chat','生成方式':'Generation','Codex 订阅':'Codex subscription','API 模型':'API model','模型':'Model','推理强度':'Reasoning effort',
  '低更快、更省额度；高更细致，等待更久。':'Low is faster and uses less quota; High is more thorough but slower.','登录与 API…':'Sign-in & API…',
  '编辑草稿':'Edit draft','完整提示词':'Full prompt','关联对话 / 资料':'Linked chats / sources','停止':'Stop','读取对话':'Read chat','核对疑问':'Check concern','查阅资料':'Look up sources',
  '从一段 Codex 对话开始':'Start from a Codex chat','选择对话':'Pick a chat','左侧按项目列出本机对话':'Local chats are listed by project on the left','写下疑问':'Write your concern',
  '或点下方按钮选个方向':'or pick a direction with the buttons below','确认后生成完整提示词':'Confirm, then generate the full prompt','你的要求 / 草稿':'Your request / draft',
  '快捷键：Tab 接受建议；Esc 忽略建议；Ctrl+Enter 核对并起草；Ctrl+Shift+Enter 生成完整提示词。':'Shortcuts: Tab accepts the suggestion; Esc dismisses it; Ctrl+Enter checks and drafts; Ctrl+Shift+Enter generates the full prompt.',
  '建议草稿':'Suggested draft','忽略':'Dismiss','Tab 接受':'Tab to accept','根据编辑后的草稿生成，可继续修改后复制。':'Generated from your edited draft; you can keep editing before copying.',
  '阅读':'Read','编辑':'Edit','历史版本':'History','返回修改草稿':'Back to the draft','先给建议，再由你决定':'Suggestions first, you decide','生成完整提示词':'Generate full prompt',
  '复制并回到 Codex':'Copy & return to Codex','对话与依据':'Chat & evidence','同步':'Sync','核对结论':'Review verdict','原话与待核实事项':'Quotes & open checks','参考来源':'Sources',
  '选中对话后每 15 秒检查一次本机 Codex 记录，有新进度会自动同步，不改动你的草稿；生成前也会再读一次。不会把草稿自动发回 Codex。':'Once a chat is selected, the local Codex record is checked every 15 seconds and new progress is synced without touching your draft; it is read again before generating. Your draft is never sent back to Codex automatically.',
  '当前参考的 Codex 输出':'Codex output in use','默认跟随最新进度':'Follows the latest progress by default','知识依据与来源':'Evidence & sources','重新查资料并起草':'Research again & draft','正在检查连接…':'Checking connection…',
  // 关联资料对话框
  '关联其他对话与网页资料':'Link other chats and web pages','主对话保持不变，只会读取你选中的对话。':'The main chat stays the same; only the chats you select are read.',
  '最多关联 3 个其他对话；生成前读取最新记录，按来源核对版本和进度。':'Link up to 3 other chats; their latest records are read before generating, and versions and progress are checked per source.',
  '搜索项目、对话标题，或粘贴 codex:// 对话链接':'Search projects or chat titles, or paste a codex:// chat link','补充网页链接（可选，每行一个，最多 4 个）':'Extra web links (optional, one per line, up to 4)',
  '生成时会自动搜索相关官方资料，也会尝试读取你添加的公开网页正文。视频画面、图片和需要登录或展开的评论不属于已读取内容；读取失败会明确列出。选中的相关聊天文字将随本轮请求交给你选择的模型，不会自动发到其他 Codex 对话。':'Generating searches for relevant official documentation and tries to read the text of public pages you add. Video, images and comments that need sign-in or expanding are not read; failures are listed clearly. The selected chat text goes to the model you chose with this request and is never sent to other Codex chats automatically.',
  '取消':'Cancel','保存参考来源':'Save sources',
  // 登录与 API 对话框
  'API 与 Codex 登录':'API & Codex sign-in','选择用订阅额度还是 API 生成，二者互不自动切换。':'Choose whether to generate with your subscription or the API; they never switch automatically.','完成':'Done',
  'Codex 订阅额度':'Codex subscription','通过本机官方 Codex CLI 的 ChatGPT 登录使用订阅额度，无需填写 API Key。登录状态以 CLI 检查结果为准。':'Uses your subscription through the ChatGPT sign-in of the official local Codex CLI; no API key needed. Sign-in status follows the CLI check.',
  '正在检查登录…':'Checking sign-in…','打开官方登录窗口':'Open the official sign-in window','检查登录':'Check sign-in',
  '在打开的终端与浏览器完成登录后，点击“检查登录”。也可在终端运行':'After signing in through the terminal and browser that open, click “Check sign-in”. You can also run',
  '。这会更新本机 Codex CLI 使用的账号。':' in a terminal. This updates the account used by the local Codex CLI.',
  '在模型管理中修改 API Key、接口地址和模型；启用并保存后返回工作台，在右上角的生成设置里切换到“API 模型”。API 由接口服务商单独计费。':'Change the API key, endpoint and models in the model manager; after enabling and saving, come back and switch to “API model” in the generation settings at the top right. The API is billed separately by the provider.',
  '打开 API 模型管理':'Open API model manager',
  // 设置
  '聊天记录来自本机 Codex：选中对话后有新进度会自动同步，生成前也会刷新。不会自动发送你的草稿。':'Chat records come from the local Codex: new progress syncs automatically once a chat is selected and is refreshed before generating. Your draft is never sent automatically.',
  '项目档案与设置':'Project profiles & settings','档案保存背景、约束与验收要求，切换对话时按项目自动带入。':'Profiles keep background, constraints and acceptance criteria, and are applied per project when you switch chats.',
  '原有工具 ↗':'Original tool ↗','已保存档案':'Saved profiles','新建':'New','删除':'Delete','档案名称':'Profile name','项目背景与当前进度':'Project background & current progress',
  '约束 / 已否定的方向':'Constraints / rejected directions','交付与验收要求':'Deliverables & acceptance criteria','本轮读取的对话':'Chat read this round','导入文件':'Import file','导出档案':'Export profiles',
  '查看完整资料':'View full material','保存档案':'Save profile','写法偏好':'Writing preferences',
  '对所有对话生效。起草和生成完整提示词时都会参考；与本轮要求冲突时，以本轮要求为准。':'Applies to every chat, both when drafting and when generating the full prompt; this round’s request wins if they conflict.',
  '快捷起草按钮':'Quick draft buttons','每行一个，格式为“按钮名｜填入输入框的开头”，最多 8 个。点按钮会把开头放进输入框并立即起草。':'One per line, as “Button｜Opening placed in the input box”, up to 8. Clicking a button puts the opening in the input box and drafts right away.',
  '恢复默认':'Restore defaults','外观':'Appearance','界面语言 / Language':'界面语言 / Language','中文':'中文',
  '切换后界面会重新加载一次，草稿和档案不受影响；起草和生成的提示词使用同一种语言。':'The interface reloads once after switching; drafts and profiles are kept. Drafts and generated prompts use the same language.',
  '工作台配色':'Color theme','跟随系统':'Follow system','浅色':'Light','深色':'Dark','行为':'Behavior',
  'Codex 里有新进度时自动同步记录（不会改动草稿）':'Sync records automatically when Codex has new progress (your draft is not changed)',
  '选对话或输入停顿后自动核对并起草':'Check and draft automatically after picking a chat or pausing while typing','原有通用优化工具也使用此档案':'The original general optimizer uses this profile too',
  // 无障碍标签与提示
  'Codex 提示词工作台':'Codex Prompt Workbench','项目与对话':'Projects & chats','搜索项目或对话':'Search projects or chats','刷新对话列表':'Refresh chat list','按项目分类的对话':'Chats by project',
  '本机没有文字记录的对话无法读取，可能只保存在云端或迁移时没有带过来':'Chats without a local text record cannot be read; they may exist only in the cloud or were not carried over in a migration',
  '展开或收起项目导航':'Expand or collapse project navigation','生成方式、模型与推理强度':'Generation mode, model and reasoning effort','生成设置':'Generation settings',
  '使用 Codex 订阅额度':'Use the Codex subscription','使用软件中配置的 API 模型':'Use the API models configured in this app','生成模型':'Generation model','刷新模型':'Refresh models','刷新模型列表':'Refresh model list',
  '同步记录':'Sync record','同步当前对话的最新本地记录':'Sync the latest local record of this chat','提示词编辑区':'Prompt editor','编辑阶段':'Editing stage','本轮运行状态':'Run status','处理步骤':'Steps',
  '直接写下你发现的问题，例如：穿模问题没解决啊。\n也可以留空，或点下方按钮按某个方向起草。':'Write down the problem you noticed, e.g. “The clipping still isn’t fixed.”\nOr leave it empty, or pick a direction with the buttons below.',
  '按方向起草':'Draft by direction',
  '快捷键\nTab　接受建议\nEsc　忽略建议\nCtrl+Enter　核对并起草\nCtrl+Shift+Enter　生成完整提示词\n结果页 Ctrl+Enter　复制':'Shortcuts\nTab  accept suggestion\nEsc  dismiss suggestion\nCtrl+Enter  check & draft\nCtrl+Shift+Enter  generate full prompt\nCtrl+Enter on the result  copy',
  '查看方式':'View mode','完整提示词（阅读视图，双击编辑）':'Full prompt (reading view, double-click to edit)',
  '复制完整提示词，并在 Codex 桌面端打开这段对话（不会自动发送）':'Copy the full prompt and open this chat in the Codex desktop app (nothing is sent automatically)',
  '当前对话与核对依据':'Current chat and evidence','读取最新本地记录':'Read the latest local record','收起对话与依据':'Collapse chat & evidence','问题核对':'Concern check','参考的 Codex 回复':'Codex reply in use',
  '例如：角色动作、视频分析':'e.g. character animation, video analysis','关闭连接设置':'Close connection settings','关闭设置':'Close settings','保存的项目档案':'Saved project profiles',
  '例如：语气直接，不客套；先说要改什么，再说怎么验收；最多 5 条要点；不要中英混杂。':'e.g. direct tone, no pleasantries; say what to change first, then how to check it; at most 5 points.',
  // 主进程与读取器返回的消息
  '未找到本机 Codex CLI。请先安装官方 Codex 终端并运行 codex login。':'Codex CLI was not found on this computer. Install the official Codex CLI and run codex login first.',
  '模型或请求无效':'Invalid model or request','请求内容无效':'Invalid request content','请求内容过长':'The request is too long','推理强度无效':'Invalid reasoning effort',
  'Codex 请求失败':'The Codex request failed','Codex 未返回完整的完成结果':'Codex did not return a complete result',
  'Codex 未登录或不可用，请点右上角的登录状态按钮，打开官方登录窗口。':'Codex is not signed in or unavailable; click the sign-in status button at the top right to open the official sign-in window.',
  '已通过 ChatGPT 登录 · 使用 Codex 订阅额度':'Signed in with ChatGPT · using the Codex subscription',
  '当前不是 ChatGPT 登录，请点右上角“Codex 未登录”完成登录；不会自动切到 API。':'Not signed in with ChatGPT; click “Codex not signed in” at the top right to sign in. It will not switch to the API on its own.',
  '正在生成内容，请等本轮结束后再登录。':'Generation in progress; sign in after this run finishes.','无法打开官方登录窗口。请在终端运行 codex login。':'Could not open the official sign-in window. Run codex login in a terminal.',
  '已启动官方登录窗口；完成浏览器登录后，请点击“检查登录”。':'Official sign-in window opened; after signing in in the browser, click “Check sign-in”.',
  '上一条 Codex 请求尚未结束，请稍候再试。':'The previous Codex request has not finished; try again shortly.','本轮 Codex 请求已取消':'This Codex request was cancelled',
  '无法启动本机 Codex，请检查安装后重试。':'Could not start the local Codex; check the installation and try again.','Codex 请求超时，请检查终端连接后重试。':'The Codex request timed out; check the connection and try again.',
  'Codex 退出异常':'Codex exited unexpectedly','Codex 订阅额度或速率限制，请稍后重试；没有切换到 API。':'Codex subscription quota or rate limit reached; try again later. Nothing was switched to the API.',
  'Codex 登录已失效，请点右上角的登录状态按钮重新登录后重试。':'The Codex sign-in has expired; click the sign-in status button at the top right to sign in again, then retry.',
  'Codex 未完成本轮请求，请检查终端连接后重试；没有切换到 API。':'Codex did not finish this request; check the connection and try again. Nothing was switched to the API.',
  '无效的对话':'Invalid chat','仅允许本软件调用 Codex':'Only this app may call Codex','无效的 Codex 操作':'Invalid Codex action','仅允许本软件检索资料':'Only this app may run research',
  '检索请求无效':'Invalid research request','资料读取超时或失败，请检查网络后重试。':'Reading sources timed out or failed; check your network and try again.','资料结果无法解析':'Could not parse the research result',
  '仅允许本软件打开 Codex 对话':'Only this app may open Codex chats','仅允许本软件读取本机对话':'Only this app may read local chats','无效的对话请求':'Invalid chat request',
  '读取 Codex 失败，请确认本机 Python 与 Codex 记录可用。':'Could not read Codex; make sure the local Python and Codex records are available.','Codex 返回数据无法解析':'Could not parse the data returned by Codex',
  '这段对话在本机没有文字记录，可能只保存在云端，或迁移时没有带过来。请先在 Codex 桌面端打开它，再回到这里刷新对话列表。':'This chat has no text record on this computer; it may exist only in the cloud or was not carried over in a migration. Open it in the Codex desktop app first, then come back and refresh the chat list.',
  '尚无本机 Codex 对话记录，请先在 Codex 桌面端打开需要参考的对话。':'No local Codex chat records yet; open the chat you need in the Codex desktop app first.',
  '未命名对话':'Untitled chat','找不到指定对话':'Chat not found','对话记录不在本机 Codex 日志目录内':'The chat record is outside the local Codex log folder',
  '此对话没有可导入的本地文字记录，可能尚未同步到本机':'This chat has no local text record to import; it may not be synced to this computer yet',
  '仅支持无凭证的公开 HTTPS 网页':'Only public HTTPS pages without credentials are supported','不读取本机或内网地址':'Local and intranet addresses are not read','页面超过读取上限':'The page exceeds the read limit',
  '暂不支持此页面的压缩格式':'This page’s compression format is not supported','解压后页面超过读取上限':'The page exceeds the read limit after decompression','页面文字编码无法可靠读取':'The page’s text encoding cannot be read reliably',
  '不是可读文字':'Not readable text','重定向不在官方文档来源内':'The redirect leaves the official documentation sources','非官方文档地址':'Not an official documentation address','页面不是可读文档':'The page is not a readable document',
  '无效搜索结果':'Invalid search result','检索词无效；请只使用软件名称与技术问题，不包含路径、账号或密钥。':'Invalid search query; use only software names and technical questions, without paths, accounts or keys.',
  '网页链接无效：最多 4 个公开 HTTPS 链接，不支持本机、内网或带登录凭证的地址。':'Invalid web links: up to 4 public HTTPS links; local, intranet and credentialed addresses are not supported.',
  '你添加的网页':'Page you added','模型提出的官方文档候选':'Official doc suggested by the model','网页搜索结果':'Web search result','官方文档索引匹配':'Official docs index match',
  '搜索服务未返回可用结果':'The search service returned nothing usable','页面被拦截或内容不足':'The page was blocked or had too little content','原文与本轮检索词不够相关':'The text is not relevant enough to this round’s queries',
  '仅读取公开网页文字；未播放视频、未识别图片、未展开或登录读取完整评论。':'Only public page text was read; videos were not played, images not recognized, and comments not expanded or read behind sign-in.',
  '官方文档正文，不是本地工程的验证结果。':'Official documentation text, not a verification of your local project.',
  '未读取到相关正文（访问失败、内容不足或不相关）':'No relevant text was read (access failed, too little content, or not relevant)','检索请求过长':'The research request is too long',
  '模型未返回有效检索计划，请重试。':'The model did not return a valid research plan; try again.','模型未返回有效检索计划':'The model did not return a valid research plan',
  '检索计划缺少有效技术关键词。':'The research plan has no valid technical keywords.','本轮技术问题':'This round’s technical question',
  '复用本轮核对结果与已阅读资料':'Reusing this round’s review and the sources already read','沿用起草时的核对结论（当时未读到网页资料）':'Reusing the review from drafting (no web sources were read then)',
  '正在逐条核对最新记录，判断你的疑问有什么依据…':'Checking the latest records one by one to see what supports your concern…',
  '草稿已变化，放弃旧检索计划':'The draft changed; the old research plan was dropped','最多添加 4 个网页链接。':'Add at most 4 web links.',
  '核对完成，正在查阅解决本轮问题需要的资料…':'Check done; looking up the sources this problem needs…','资料读取失败':'Reading sources failed','草稿已变化，放弃旧资料':'The draft changed; the old sources were dropped',
  '没有读取到与本轮问题相关的网页正文':'No web page text relevant to this problem was read',
  '请填写本轮要求：哪里不满意，或这次要做什么。':'Fill in this round’s request: what is wrong, or what to do this time.','请先导入对话或粘贴要针对的 Codex 输出。':'Import a chat or paste the Codex output to target first.',
  '资料过长，请删减无关对话后再生成。':'The material is too long; remove unrelated chat text before generating.','请先选择一个已启用的模型。':'Choose an enabled model first.',
  '模型未返回提示词，请检查连接或更换模型。':'The model returned no prompt; check the connection or switch models.','参考对话无效：最多选择 3 个其他对话。':'Invalid reference chats: choose at most 3 other chats.',
  '未命名参考对话':'Untitled reference chat',
  '仅凭当前文字记录，尚不能确认这个问题已被解决；需要对照最新结果复查。':'The current text record alone cannot confirm this issue is resolved; check it against the latest result.',
  '这是对聊天文字记录的核对，不能替代对截图、视频或实际运行画面的检查。':'This is a review of the chat text; it cannot replace checking screenshots, video or the running result.',
  '项目与对话总长度不能超过 60000 字符，请先精简后再优化。':'The project and chat together cannot exceed 60000 characters; trim them before optimizing.',
  '项目档案读取失败，请在项目与对话面板检查后再优化。':'Could not read the project profile; check it in the workbench before optimizing.','启用的项目档案不存在，请重新选择。':'The enabled project profile no longer exists; choose one again.'
 };
 // 由主进程或检索流程拼出的动态消息：按整句匹配，内部片段再递归翻译。
 const PATTERNS=[
  [/^沿用起草时的核对结论与 (\d+) 页资料$/,m=>`Reusing the review and ${m[1]} pages from drafting`],
  [/^已读取 (\d+) 页资料，正在结合多个来源生成…$/,m=>`Read ${m[1]} pages; combining the sources…`],
  [/^未读到相关资料（([\s\S]*)），将仅依据对话记录与核对结论起草…$/,m=>`No relevant sources were read (${translate(m[1])}); drafting from the chat record and the review only…`]
 ];
 let lang='zh';
 const has=k=>Object.prototype.hasOwnProperty.call(EN,k);
 function translate(text){
  if(lang!=='en'||typeof text!=='string'||!text)return text;
  if(has(text))return EN[text];
  const trimmed=text.trim();
  if(trimmed!==text&&has(trimmed))return text.replace(trimmed,()=>EN[trimmed]);
  for(const [re,fn] of PATTERNS){const m=trimmed.match(re);if(m)return fn(m);}
  return text;
 }
 const fill=(s,v)=>v?String(s).replace(/\{(\w+)\}/g,(_,k)=>v[k]??''):s;
 function t(text,vars){return fill(translate(text),vars);}
 // Electron 会把主进程异常包成 “Error invoking remote method 'x': Error: …”，只保留原消息。
 function clean(message){return String(message??'').replace(/^Error invoking remote method '[^']*': (?:\w*Error: )?/,'').trim();}
 function translateTree(node){
  if(lang!=='en'||!node)return;
  const doc=node.ownerDocument||node;if(typeof doc.createTreeWalker!=='function')return;const walker=doc.createTreeWalker(node,4);const texts=[];
  while(walker.nextNode())texts.push(walker.currentNode);
  for(const n of texts){const p=n.parentNode?.nodeName;if(p==='STYLE'||p==='SCRIPT')continue;const next=translate(n.nodeValue);if(next!==n.nodeValue)n.nodeValue=next;}
  for(const el of node.querySelectorAll('[placeholder],[title],[aria-label]'))for(const a of ['placeholder','title','aria-label']){const v=el.getAttribute(a);if(v){const next=translate(v);if(next!==v)el.setAttribute(a,next);}}
 }
 const api={t,translate,clean,translateTree,setLang(v){lang=v==='en'?'en':'zh';},get lang(){return lang;},dictionary:EN,patterns:PATTERNS};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WorkbenchI18n=api;
})(typeof window==='undefined'?globalThis:window);
