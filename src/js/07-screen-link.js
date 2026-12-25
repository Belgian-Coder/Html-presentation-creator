//@ Section 7: screenLink, a shared picture from the presenting window to the windows that show the slides over a local WebRTC connection (Live screen and Demo), for a file whose windows cannot reach each other.
//@ uses: sync, peerWindow, postToWindow, extraWindows, hasPresenterView (from 05-sync, 12c-extra-windows, 03c-interface)
//@ where: shared
  /* ---- A shared picture over a connection of this computer ----
     A file opened from disk keeps its windows apart, so a window cannot be given the presenting window's stream. A WebRTC connection between
     them carries it at full size (no server: iceServers is empty). The signalling goes over the windows' own messages (`share-rtc`), and the
     window that shows the picture asks for it ({ need }), so a reloaded window gets it again. Until it is connected, the sender relays JPEG
     frames. `id` names the picture: 'demo', or 'fx:<slide>:<place>' for a live screen on a slide. */
  const screenLink = {
    served: new Map(),    // presenting window: id -> { streams: () => ({ screen, camera }), changed(), live?() (false: the screen is sent at 1 frame a second) }
    sending: new Map(),   // presenting window: id -> Map(window -> connection)
    taking: new Map(),    // showing window: id -> { pc, show, streams, at }
    /** Presenting window: the windows that can take a connection for the picture `id` (for a Live screen the two-pane side-by-side window keeps the frames: both its panes get them; a demo covers both). */
    windows(id) {
      const extra = hasPresenterView() ? extraWindows.alive().filter(item => !(item.unanswered > 5) && (id === 'demo' || item.view !== 'split') && (extraWindows.isAudienceOutput(item) || item.view === 'obs')).map(item => item.win) : [];
      return Array.from(new Set([peerWindow(), ...extra].filter(Boolean)));
    },
    /** Presenting window: the picture `id` can be asked for; `changed` runs when a connection comes up or goes. */
    serve(id, streams, changed, live) { this.served.set(id, { streams, changed, live }); },
    /** The streams' names, to know when one was added or went. */
    key(streams) { return [streams.screen, streams.camera].map(stream => (stream ? stream.id : '')).join(' '); },
    /** Presenting window: true when window `win` has the picture `id` as it is now (another camera or screen: it is offered again). */
    has(id, win) {
      const pc = (this.sending.get(id) || new Map()).get(win), served = this.served.get(id);
      if (!pc || !served) return false;
      if (pc.made !== this.key(served.streams())) { this.offer(id, win); return false; }
      return pc.connectionState === 'connected';
    },
    /** Presenting window: a new connection to `win` with the picture's streams. */
    offer(id, win) {
      const served = this.served.get(id), streams = served.streams(), peers = this.sending.get(id) || new Map();
      this.sending.set(id, peers);
      if (peers.has(win)) peers.get(win).close();
      peers.delete(win);
      if (!streams.screen) return;
      const pc = new RTCPeerConnection({ iceServers: [] });
      pc.made = this.key(streams);
      peers.set(win, pc);
      pc.onicecandidate = event => { if (event.candidate) postToWindow(win, 'share-rtc', { id, ice: event.candidate.toJSON() }); };
      pc.onconnectionstatechange = () => served.changed();
      const screen = streams.screen.getVideoTracks()[0];
      if (screen) screen.contentHint = 'detail';   // (small text stays sharp)
      const sender = screen && pc.addTrack(screen, streams.screen);
      if (streams.camera) streams.camera.getVideoTracks().forEach(track => pc.addTrack(track, streams.camera));
      pc.screen = sender;
      pc.createOffer().then(offer => pc.setLocalDescription(offer)).then(() => {
        if (peers.get(win) !== pc) return undefined;   // (replaced or closed meanwhile)
        postToWindow(win, 'share-rtc', { id, offer: pc.localDescription.toJSON(), camera: streams.camera ? streams.camera.id : '' });
        return this.tune(id, pc);
      }).catch(() => {});
    },
    /** Presenting window: how the screen of `pc` is sent: at full size (the defaults send 720p or less), and 1 frame a second while the picture is not live. */
    tune(id, pc) {
      if (!pc.screen) return undefined;
      // (one at a time: a second setParameters while one runs is refused, and a live demo stayed at 1 frame a second)
      return pc.tuning = Promise.resolve(pc.tuning).catch(() => {}).then(() => {
        const served = this.served.get(id), settings = pc.screen.getParameters();
        settings.degradationPreference = 'maintain-resolution';
        if (served && settings.encodings && settings.encodings.length) Object.assign(settings.encodings[0], { maxBitrate: 20e6, maxFramerate: !served.live || served.live() ? undefined : 1 });   // (1: a warm trickle, no blank at the next start; a cap when live halves the rate)
        return pc.screen.setParameters(settings);
      });
    },
    /** Presenting window: the picture `id` went live or stopped being so: its connections follow, without a new offer. */
    pace(id) { (this.sending.get(id) || new Map()).forEach(pc => { Promise.resolve(this.tune(id, pc)).catch(() => {}); }); },
    /** Showing window: asks for the picture `id` unless a connection is there or being made; `show(role, stream)` gets 'screen' and 'camera'. */
    ask(id, show, lost) {
      if (typeof RTCPeerConnection !== 'function' || !peerWindow()) return;
      const held = this.taking.get(id);
      if (held) {
        held.show = show;
        held.lost = lost;
        const state = held.pc && held.pc.connectionState;
        if (state === 'connected') { this.deliver(held); return; }
        if (state !== 'failed' && state !== 'closed' && state !== 'disconnected' && Date.now() - held.at < (held.pc ? 15000 : 5000)) return;   // (a slow connection gets time)
        if (held.pc) held.pc.close();
      }
      this.taking.set(id, { pc: null, show, lost, streams: {}, at: Date.now() });
      postToWindow(peerWindow(), 'share-rtc', { id, need: true });
    },
    /** Showing window: hands the streams of a connected picture over. */
    deliver(take) { Object.entries(take.streams).forEach(([role, stream]) => take.show(role, stream)); },
    /** Showing window: answers an offer. */
    answer(id, take, data) {
      if (take.pc) { Object.values(take.streams).forEach(stream => { stream.lost = true; }); take.pc.close(); }   // (no event tells the old pictures are dead)
      const pc = take.pc = new RTCPeerConnection({ iceServers: [] });
      take.streams = {};
      take.at = Date.now();
      pc.onicecandidate = event => { if (event.candidate && peerWindow()) postToWindow(peerWindow(), 'share-rtc', { id, ice: event.candidate.toJSON() }); };
      pc.ontrack = event => { const stream = event.streams[0]; if (stream) take.streams[stream.id === data.camera ? 'camera' : 'screen'] = stream; };
      pc.onconnectionstatechange = () => {
        if (take.pc !== pc) return;
        if (pc.connectionState === 'connected') this.deliver(take);
        else if (take.lost && /^(failed|closed|disconnected)$/.test(pc.connectionState)) take.lost();
      };
      pc.setRemoteDescription(data.offer).then(() => pc.createAnswer()).then(answer => pc.setLocalDescription(answer))
        .then(() => { if (peerWindow()) postToWindow(peerWindow(), 'share-rtc', { id, answer: pc.localDescription.toJSON() }); }).catch(() => {});
    },
    /** A `share-rtc` message from window `source`. */
    signal(source, data) {
      if (typeof RTCPeerConnection !== 'function' || !source) return;
      const id = String(data.id || '');
      if (!sync.isAudience) {
        if (!this.served.has(id) || !this.windows(id).includes(source)) return;
        if (data.need) { this.offer(id, source); return; }
        const pc = (this.sending.get(id) || new Map()).get(source);
        if (pc && data.answer) pc.setRemoteDescription(data.answer).catch(() => {});
        else if (pc && data.ice) pc.addIceCandidate(data.ice).catch(() => {});
        return;
      }
      const take = source === peerWindow() && this.taking.get(id);
      if (!take) return;
      if (data.offer) this.answer(id, take, data);
      else if (data.ice && take.pc) take.pc.addIceCandidate(data.ice).catch(() => {});
    },
    /** The picture `id` ends: its connections close (either side). */
    close(id) {
      (this.sending.get(id) || new Map()).forEach(pc => pc.close());
      this.sending.delete(id);
      const take = this.taking.get(id);
      if (take && take.pc) take.pc.close();
      this.taking.delete(id);
    },
    /** Presenting window: window `win` just loaded: what was connected to it is gone. */
    forget(win) { this.sending.forEach((peers, id) => { const pc = peers.get(win); if (!pc) return; pc.close(); peers.delete(win); const served = this.served.get(id); if (served) served.changed(); }); },
  };
