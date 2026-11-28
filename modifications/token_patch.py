"""Preserve provider usage through the existing streaming path, no extra request."""
def once(text, old, new):
    assert text.count(old)==1, (old[:100],text.count(old))
    return text.replace(old,new,1)

def patch_preload(text):
    start=text.index('sendMessageStream: async (messages, provider, callbacks)')
    end=text.index('// Send streaming message with tools',start)
    part=text[start:end]
    part=once(part,'(messages, provider, callbacks)','(messages, provider, callbacks, options = {})')
    part=once(part,'const finishListener = (event) =>','const finishListener = (event, metadata) =>')
    part=once(part,'callbacks.onFinish();','callbacks.onFinish(metadata);')
    part=once(part,"'llm-sendMessageStream', messages, provider, streamId)","'llm-sendMessageStream', messages, provider, streamId, {includeUsage: options.includeUsage === true})")
    return text[:start]+part+text[end:]

def patch_main(text):
    start=text.index("ipcMain.handle('llm-sendMessageStream',")
    end=text.index("ipcMain.handle('llm-sendMessageStreamWithTools',",start)
    part=text[start:end]
    part=once(part,'(event, messages, provider, streamId)','(event, messages, provider, streamId, options = {})')
    part=once(part,'const callbacks = {','const callbacks = {\n        includeUsage: options.includeUsage === true,')
    part=once(part,'onComplete: () =>','onComplete: (response) =>')
    part=once(part,'event.sender.send(`stream-finish-${streamId}`);','event.sender.send(`stream-finish-${streamId}`, {usage: response?.metadata?.usage, tokens: response?.metadata?.tokens});')
    return text[:start]+part+text[end:]

def patch_adapter(text):
    # Both bundled CJS and ESM have the same method bodies, with different indentation.
    start=text.index('async sendResponsesMessageStream(')
    end=text.index('extractResponsesText(outputItems)',start)
    part=text[start:end]
    part=once(part,'let accumulatedContent = "";','let reportedUsage;\n    let accumulatedContent = "";')
    part=once(part,'const completedResponse = event.response;','const completedResponse = event.response;\n          reportedUsage = completedResponse?.usage;')
    part=once(part,'model: config.modelMeta.id\n','model: config.modelMeta.id, usage: reportedUsage\n')
    text=text[:start]+part+text[end:]
    start=text.index('async doSendMessageStream(messages, config, callbacks)',text.index('async sendResponsesMessageStream('))
    end=text.index('async sendMessageStreamWithTools(',start)
    part=text[start:end]
    part=once(part,'const stream = await openai.chat.completions.create(completionConfig);','if (callbacks.includeUsage) completionConfig.stream_options = {...completionConfig.stream_options, include_usage: true};\n      const stream = await openai.chat.completions.create(completionConfig);\n      let reportedUsage;')
    part=once(part,'for await (const chunk of stream) {','for await (const chunk of stream) {\n        if (chunk.usage) reportedUsage = chunk.usage;')
    part=part.replace('chunk.choices[0]','chunk.choices?.[0]')
    part=once(part,'model: config.modelMeta.id\n','model: config.modelMeta.id, usage: reportedUsage\n')
    return text[:start]+part+text[end:]
