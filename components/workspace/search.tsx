'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, CornerDownLeft, Layers, Search, X, type LucideIcon } from 'lucide-react';
import type { View, Workspace } from './ui';
import './search.css';

type Page = {name: View; icon: LucideIcon};
type Props = {workspace: Workspace; pages: readonly Page[]; close: () => void};

export function WorkspaceSearch({ workspace, pages, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const term = query.toLowerCase().trim();
  const matches = [
    ...pages.map(({name, icon}) => ({
      key: 'page:' + name, label: name === 'Integration' ? 'Integration guide' : name,
      detail: 'Page', icon, open: () => workspace.setView(name),
    })),
    ...workspace.apps.map(app => ({
      key: 'app:' + app.id, label: app.name, detail: app.domain + (app.archived ? ' · Archived' : ''),
      icon: Layers, open: () => { workspace.setAppId(app.id); workspace.setView('Overview'); },
    })),
  ].map(item => {
    const label = item.label.toLowerCase();
    const rank = label === term ? 0 : label.startsWith(term) ? 1 : label.includes(term) ? 2 :
      item.key.startsWith('app:') && item.detail.toLowerCase().includes(term) ? 3 : 4;
    return { ...item, rank };
  }).filter(item => item.rank < 4).sort((a,b) => a.rank - b.rank);
  const active = Math.min(index, matches.length - 1);

  useEffect(() => {
    const panel = dialog.current!;
    const viewport = window.visualViewport;
    function resize() {
      if (!viewport) return;
      panel.style.setProperty('--visible-height', viewport.height + 'px');
      panel.style.setProperty('--visible-top', viewport.offsetTop + 'px');
    }
    resize();
    panel.showModal();
    input.current?.focus({preventScroll:true});
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
      panel.close();
    };
  }, []);

  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({block:'nearest'});
  }, [active, term]);

  function choose(i: number) {
    if (!matches[i]) return;
    close();
    matches[i].open();
  }

  return <dialog className="workspace-search" ref={dialog} aria-label="Search workspace"
    onCancel={close} onClick={e => {
      if (e.target !== e.currentTarget) return;
      const box = e.currentTarget.getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) close();
    }}>
    <div className="finder-input">
      <Search size={20} aria-hidden/>
      <input ref={input} role="combobox" aria-label="Search workspace" autoComplete="off"
        aria-controls={listId} aria-expanded="true" aria-autocomplete="list"
        aria-activedescendant={active>=0 ? listId + '-' + active : undefined}
        placeholder="Search pages and apps…" value={query}
        onChange={e => {setQuery(e.target.value); setIndex(0); if(list.current) list.current.scrollTop=0;}}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing || !matches.length) return;
          if (e.key === 'Enter') { e.preventDefault(); choose(active); }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setIndex((active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
          }
        }}/>
      <button type="button" aria-label="Close search" onClick={close}><X size={18}/></button>
    </div>
    <div className="finder-label" role="status">{term ? matches.length + (matches.length===1?' result':' results') : 'Quick navigation'}</div>
    <div className="finder-results" id={listId} role="listbox" aria-label="Pages and applications" ref={list}>
      {matches.map(({key,label,detail,icon:Icon},i) =>
        <div id={listId+'-'+i} key={key} role="option" aria-selected={i===active}
          onMouseDown={e=>e.preventDefault()} onClick={()=>choose(i)}>
          <Icon size={17} aria-hidden/>
          <span>{label}{detail!=='Page' && <small>{detail}</small>}</span>
          {i===active ? <CornerDownLeft size={15} aria-hidden/> : <ArrowUpRight size={15} aria-hidden/>}
        </div>)}
      {!matches.length && <p>No matches. Try a page, app name or domain.</p>}
    </div>
    <div className="finder-keys" aria-hidden><kbd>↑</kbd><kbd>↓</kbd> Navigate <kbd>Enter</kbd> Open <kbd>Esc</kbd> Close</div>
  </dialog>;
}
