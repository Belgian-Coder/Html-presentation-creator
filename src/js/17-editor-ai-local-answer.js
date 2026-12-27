//@ localAI continued: answering (answer, complete, warm, guide kept, session).
//@ inside: const localAI = { ... } (from 17-editor-ai-local)
//@ uses: onDeviceAI, openIdb, idbRun, ui, escapeHtml, runSafely, fileSizeText (from 17-editor-ai, 03-helpers, 04-texts, 03, 03-helpers-data)
//@ where: editor-only
    /** One chat request on the loaded model: the text so far goes to `onText`; the share of the prompt read to `onProgress`. An answer that goes quiet (no first word after AI_LOCAL.firstTokenMs, nothing more after AI_LOCAL.quietMs) is stopped with a TimeoutError. */
    async answer(wllama, { messages, schema, signal, onText, onProgress, maxTokens }) {
      const system = messages[0] && messages[0].role === 'system' ? messages[0].content : '';
      this.slotSystem = '';   // (round 255: while it runs, and after a failure or Stop, what the one slot holds is not known: the guide is put back before the next request)
      const quiet = new AbortController(), activity = this.activity = { phase: 'reading', share: null, chars: 0 };
      let timer = 0;
      const wait = ms => { clearTimeout(timer); timer = setTimeout(() => quiet.abort(), ms); };
      const options = { messages, stream: true, max_tokens: maxTokens || AI_LOCAL.answerTokens, temperature: 0.2, top_p: 0.9, cache_prompt: true,
        chat_template_kwargs: { enable_thinking: false }, abortSignal: quiet.signal, return_progress: !!onProgress };
      if (schema) options.response_format = { type: 'json_schema', json_schema: { name: 'answer', schema, strict: true } };
      let text = '';
      const stop = () => quiet.abort();
      if (signal) { if (signal.aborted) quiet.abort(); else signal.addEventListener('abort', stop, { once: true }); }   // (Stop reaches the worker through the same signal)
      wait(AI_LOCAL.firstTokenMs);
      try {
        for await (const chunk of await wllama.createChatCompletion(options)) {
          const piece = chunk.choices && chunk.choices[0] && chunk.choices[0].delta && chunk.choices[0].delta.content;
          if (piece) { text += piece; activity.phase = 'writing'; activity.chars = text.length; wait(AI_LOCAL.quietMs); if (onText) onText(text); }
          const progress = chunk.prompt_progress;
          if (progress && progress.total > 0) { activity.share = Math.min(1, progress.processed / progress.total); if (!piece && activity.phase === 'reading') wait(AI_LOCAL.firstTokenMs); if (onProgress) onProgress(activity.share); }
        }
      } catch (error) {
        if (signal && signal.aborted) throw aiStopped();
        if (quiet.signal.aborted) throw new DOMException(ui('ai.localQuiet'), 'TimeoutError');
        throw error;
      } finally {
        clearTimeout(timer);
        if (signal) signal.removeEventListener('abort', stop);   // (a signal that lives on, the panel's, keeps no listener per answer)
        if (this.activity === activity) this.activity = null;
      }
      if (signal && signal.aborted) throw aiStopped();
      if (quiet.signal.aborted) throw new DOMException(ui('ai.localQuiet'), 'TimeoutError');
      this.slotSystem = system;   // (the prompt the one slot holds from now on)
      return text;
    },
    /** The full answer to `request` ({ messages, schema, signal, onText }): loads the model first, and on a failed GPU run tries once on the CPU. */
    complete(request) {
      const { signal } = request;
      if (!signal) return this.completeNow(request);
      if (signal.aborted) return Promise.reject(aiStopped());
      let onStop;
      const stopped = new Promise((resolve, reject) => { onStop = () => reject(aiStopped()); signal.addEventListener('abort', onStop, { once: true }); });   // (Stop answers at once; a request behind the warm-up in the worker is cancelled as it comes up)
      const work = this.completeNow(request);
      return Promise.race([work, stopped]).finally(() => signal.removeEventListener('abort', onStop));
    },
    /** Queue the actual work on the single slot, even when Stop has already answered the caller. */
    completeNow(request) {
      const work = (this.completions || Promise.resolve()).then(() => this.runComplete(request));
      this.completions = work.then(() => {}, () => {});
      return work;
    },
    /** Run one request, including any CPU retry, before releasing the slot. */
    async runComplete(request) {
      if (request.signal && request.signal.aborted) throw aiStopped();
      if (aiLocalTooLong(request.messages, AI_LOCAL.context - AI_LOCAL.answerTokens)) throw new DOMException(ui('ai.tooMuch'), 'QuotaExceededError');
      this.lastError = '';   // (a new request: a load that failed before is tried again)
      this.active++; this.settle();
      try {
        await this.clearWarm(request);
        let wllama = await this.ensure();
        if (request.signal && request.signal.aborted) throw aiStopped();
        const system = request.messages[0] && request.messages[0].role === 'system' ? request.messages[0].content : '';
        if (system && system !== this.slotSystem && !this.warmingNow && this.active === 1) await this.restoreGuide(wllama, system);   // (another prompt used the one slot, such as a translation: the guide read before is put back, not read again)
        if (request.signal && request.signal.aborted) throw aiStopped();
        try { return await this.answer(wllama, request); } catch (error) {
          if (!aiShouldFallBackToCpu(error, this.device) || (request.signal && request.signal.aborted)) throw error;
          this.unload(); this.cpuForced = true;   // (the model loads on the CPU; if that fails too, the GPU is tried again next time)
          try { wllama = await this.ensure(); return await this.answer(wllama, request); } catch (again) { this.cpuForced = false; throw again; }
        }
      } catch (error) {
        if (error && typeof error === 'object') error.local = true;   // (from the local model: being offline explains nothing, see aiFailedText)
        throw error;
      } finally { this.active--; this.settle(); }
    },
    /** Round 255: a warm-up still running on the one slot ends before a request uses it: waited for when it reads the same guide (the request then starts from it), called off when the request has another prompt, or when Stop is pressed while it waits. */
    async clearWarm(request) {
      const job = this.warmJob, signal = request.signal;
      if (!job) return;
      const system = request.messages[0] && request.messages[0].role === 'system' ? request.messages[0].content : '';
      const callOff = () => { if (this.warmJob === job && this.warmStop) this.warmStop.abort(); };
      if (system !== this.warmKey || (signal && signal.aborted)) callOff();
      if (signal) signal.addEventListener('abort', callOff, { once: true });
      try { await job; } finally { if (signal) signal.removeEventListener('abort', callOff); }
      if (signal && signal.aborted) throw aiStopped();
    },
    /** Warms the model with the guide: the guide, as the first message, is read once (cache_prompt keeps it), in the background; what the model read of it is kept in this browser and put back on the next load (keepGuide, restoreGuide). */
    warm(system) {
      if (!system || (this.warmKey === system && (this.warmingNow || this.slotSystem === system))) return;   // (warm already, unless another prompt has used the slot since)
      if (this.active) { const at = this.generation; this.idle().then(() => { if (this.generation === at) this.warm(system); }); return; }   // (the one slot is answering: after that; a request never waits for this)
      if (this.warmStop) this.warmStop.abort();
      const own = this.generation, stop = this.warmStop = new AbortController(), mine = () => this.generation === own && this.warmStop === stop;   // (unload, Forget or CPU only meanwhile: this warm-up says nothing more)
      this.warmKey = system;
      this.warmingNow = true; this.progress = 0; this.settle();
      const job = this.warmJob = Promise.resolve(this.warmJob).then(async () => {
        if (!mine()) throw aiStopped();
        const wllama = await this.ensure();
        if (!mine()) throw aiStopped();
        if (await this.restoreGuide(wllama, system)) return;   // (read on an earlier load: put back, not read again)
        if (!mine()) throw aiStopped();
        await this.answer(wllama, { messages: [{ role: 'system', content: system }, { role: 'user', content: 'Hello' }], maxTokens: 1, signal: stop.signal,
          onProgress: share => { if (!mine()) return; this.progress = share; this.setState('warming', { progress: share }); } });
        if (mine()) await this.keepGuide(wllama, system);
      })
        .catch(() => { if (mine()) this.warmKey = ''; })
        .finally(() => { if (this.warmJob === job) this.warmJob = null; if (!mine()) return; this.warmStop = null; this.warmingNow = false; this.progress = null; this.settle(); });
    },
    /** The IndexedDB key of a kept guide: one per model file, runtime pack, device, context size and guide (a guide per language of the slides; its words are kept with it). */
    guideKey(system) {
      const model = this.files.model || {}, runtime = this.files.runtime || {};
      let hash = 5381;
      for (let at = 0; at < system.length; at++) hash = (hash * 33 + system.charCodeAt(at)) >>> 0;
      return ['guide', model.name, model.size, runtime.size, this.device, AI_LOCAL.context, AI_LOCAL.parallel, hash.toString(36)].join(' ');
    },
    /** Puts back what the model read of the same guide on an earlier load (its slot state, kept by keepGuide): true when it did, false when there is none or it failed (then the guide is read). */
    async restoreGuide(wllama, system) {
      try {
        const db = await this.db(), kept = await idbRun(db, AI_LOCAL.store, 'readonly', store => store.get(this.guideKey(system)));
        if (!kept || kept.system !== system || !kept.state) return false;
        await wllama.restoreSlotState(new Uint8Array(await kept.state.arrayBuffer()), 0);
        this.slotSystem = system;
        return true;
      } catch (error) { return false; }
    },
    /** Keeps what the model read of the guide (its slot state) in this browser, so the next load need not read it again; the two guides used last (one per language of the slides, each at most AI_LOCAL.guideBytes) are kept for this model on each device (GPU, CPU), no other model's. */
    async keepGuide(wllama, system) {
      try {
        const state = await wllama.saveSlotState(0);
        if (!state || state.byteLength > AI_LOCAL.guideBytes) return;   // (too big to keep in this browser)
        const db = await this.db(), key = this.guideKey(system), mine = key.split(' ').slice(0, -1).join(' ') + ' ', model = key.split(' ').slice(0, -4).join(' ') + ' ';   // (round 255: `model` without the device: a guide read on the GPU stays when the model runs on the CPU for a while, and back)
        await idbRun(db, AI_LOCAL.store, 'readwrite', store => {
          const guides = IDBKeyRange.bound('guide ', 'guide \uffff'), all = store.getAll(guides), keys = store.getAllKeys(guides);   // (only the kept guides are read, never the model file in the same store)
          keys.onsuccess = () => {   // (a guide of another model or runtime goes; of this one, the two used last on this device stay, and the two used last on the other)
            const kept = keys.result.map((other, at) => ({ key: other, at: (all.result[at] && all.result[at].at) || 0 })).filter(item => String(item.key).startsWith('guide ') && item.key !== key);
            const newest = items => items.sort((x, y) => y.at - x.at);
            kept.filter(item => !String(item.key).startsWith(model))
              .concat(newest(kept.filter(item => String(item.key).startsWith(mine))).slice(AI_LOCAL.guides - 1))
              .concat(newest(kept.filter(item => String(item.key).startsWith(model) && !String(item.key).startsWith(mine))).slice(AI_LOCAL.guides))
              .forEach(item => store.delete(item.key));
          };
          return store.put({ system, state: new Blob([state]), at: Date.now() }, key);
        });
      } catch (error) { /* not kept: the guide is read again on the next load */ }
    },
    /** A session like the Prompt API's: `system` first in every request, `history` the messages before. */
    session(system, history = []) {
      const owner = this, messages = history.slice();
      const request = (text, options) => ({ messages: (system ? [{ role: 'system', content: system }] : []).concat(messages, [{ role: 'user', content: String(text) }]), schema: options && options.responseConstraint, signal: options && options.signal });
      return {
        inputQuota: AI_LOCAL.context - AI_LOCAL.answerTokens, inputUsage: 0,
        measureInputUsage: text => Promise.resolve(aiLocalTokens(text)),
        async prompt(text, options = {}) {
          const answer = await owner.complete(request(text, options));
          messages.push({ role: 'user', content: String(text) }, { role: 'assistant', content: answer });
          return answer;
        },
        promptStreaming(text, options = {}) {
          return new ReadableStream({ start(controller) {
            owner.complete(Object.assign(request(text, options), { onText: sofar => controller.enqueue(sofar) })).then(answer => {
              messages.push({ role: 'user', content: String(text) }, { role: 'assistant', content: answer });
              controller.close();
            }, error => controller.error(error));
          } });
        },
        clone() { return Promise.resolve(owner.session(system, messages)); },
        destroy() {},
      };
    },

