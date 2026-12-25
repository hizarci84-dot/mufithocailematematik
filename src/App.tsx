import { useEffect, useMemo, useState } from 'react';
import { CATALOG_TOPICS } from './data/catalog';
import { BRAND_CONFIG, STUDIO_PRODUCTS } from './data/products';
import type { GradeLevel, TopicModule } from './types/studio';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { LibraryExplorer } from './components/LibraryExplorer';
import { ProductsShowcase } from './components/ProductsShowcase';
import { UsageGuideModal, UsageGuideSection } from './components/UsageGuideSection';
import { AboutFooter } from './components/AboutFooter';
import { StudioPlayerModal, type PlayerTarget } from './components/StudioPlayerModal';
import {
  AssignmentPlaylistModal,
  parseAssignmentFromUrl,
  type AssignmentPlaylist,
} from './components/AssignmentPlaylistModal';
import {
  buildShowcaseTabs,
  getHeroShowcasePool,
  pickRandomShowcaseTopic,
  readLastShowcaseId,
  saveLastShowcaseId,
} from './utils/showcase';
import {
  trackFilterChange,
  trackShowcaseAction,
  trackTopicOpen,
} from './utils/analytics';

const FAV_STORAGE_KEY = 'mufithoca_favorites';
const DONE_STORAGE_KEY = 'mufithoca_completed_topics';

function getInitialTargetFromUrl(): PlayerTarget | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const aracId = params.get('arac');
    if (aracId) {
      const product = STUDIO_PRODUCTS.find((p) => p.id === aracId && p.href);
      if (product && product.href) {
        return {
          customTitle: product.title,
          customUrl: product.href,
          customProductId: product.id,
          mode: 'lab',
        };
      }
    }
    const topicId = params.get('konu');
    const mod = params.get('mod');
    if (!topicId) return null;
    const found = CATALOG_TOPICS.find((t) => t.id === topicId);
    if (!found) return null;
    return {
      topic: found,
      mode: mod === 'lab' ? 'lab' : 'animation',
    };
  } catch {
    return null;
  }
}

export function App() {
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [completedTopics, setCompletedTopics] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(DONE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [selectedGrade, setSelectedGrade] = useState<'all' | GradeLevel>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [playerTarget, setPlayerTarget] = useState<PlayerTarget | null>(() =>
    getInitialTargetFromUrl()
  );
  const [activePlaylist, setActivePlaylist] = useState<AssignmentPlaylist | null>(() =>
    parseAssignmentFromUrl(CATALOG_TOPICS)
  );
  const [isUsageModalOpen, setIsUsageModalOpen] = useState(false);

  const showcasePool = useMemo(() => getHeroShowcasePool(CATALOG_TOPICS), []);
  const [showcaseState, setShowcaseState] = useState<{
    topic: TopicModule | null;
    tabs: TopicModule[];
    nonce: number;
  }>(() => {
    const pool = getHeroShowcasePool(CATALOG_TOPICS);
    const picked = pickRandomShowcaseTopic(pool, readLastShowcaseId());
    if (picked) saveLastShowcaseId(picked.id);
    return {
      topic: picked,
      tabs: buildShowcaseTabs(pool, picked),
      nonce: 0,
    };
  });

  const handleOpenLiveShowcase = (
    scrollToTop = true,
    source: 'menu' | 'degistir' = 'menu'
  ) => {
    const nextTopic = pickRandomShowcaseTopic(showcasePool, showcaseState.topic?.id);
    if (nextTopic) {
      saveLastShowcaseId(nextTopic.id);
      trackShowcaseAction(source, nextTopic.code);
    }
    setShowcaseState((prev) => ({
      topic: nextTopic,
      tabs: buildShowcaseTabs(showcasePool, nextTopic),
      nonce: prev.nonce + 1,
    }));
    if (scrollToTop) {
      document.getElementById('ust')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectShowcaseTopic = (topic: TopicModule) => {
    saveLastShowcaseId(topic.id);
    trackShowcaseAction('sekme', topic.code);
    setShowcaseState((prev) => ({
      ...prev,
      topic,
      nonce: prev.nonce + 1,
    }));
  };

  useEffect(() => {
    document.title = `${BRAND_CONFIG.name} — ${BRAND_CONFIG.tagline}`;
    if (playerTarget?.topic) {
      trackTopicOpen(playerTarget.topic, playerTarget.mode, 'dogrudan_link');
    }
    // Sadece ilk açılışta ?konu=... bağlantısından gelen girişleri ölç
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync URL query params for easy link sharing
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (activePlaylist) {
        url.searchParams.set('liste', activePlaylist.rawParam);
        if (activePlaylist.title) url.searchParams.set('baslik', activePlaylist.title);
        if (activePlaylist.note) url.searchParams.set('not', activePlaylist.note);
        url.searchParams.delete('konu');
        url.searchParams.delete('mod');
        url.searchParams.delete('arac');
      } else if (playerTarget?.topic) {
        url.searchParams.set('konu', playerTarget.topic.id);
        url.searchParams.set('mod', playerTarget.mode);
        url.searchParams.delete('arac');
        url.searchParams.delete('liste');
        url.searchParams.delete('baslik');
        url.searchParams.delete('not');
      } else if (playerTarget?.customProductId) {
        url.searchParams.set('arac', playerTarget.customProductId);
        url.searchParams.delete('konu');
        url.searchParams.delete('mod');
        url.searchParams.delete('liste');
        url.searchParams.delete('baslik');
        url.searchParams.delete('not');
      } else {
        url.searchParams.delete('konu');
        url.searchParams.delete('mod');
        url.searchParams.delete('arac');
        url.searchParams.delete('liste');
        url.searchParams.delete('baslik');
        url.searchParams.delete('not');
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history errors
    }
  }, [playerTarget, activePlaylist]);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore storage failures
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(DONE_STORAGE_KEY, JSON.stringify(completedTopics));
    } catch {
      // Ignore storage failures
    }
  }, [completedTopics]);

  const stats = useMemo(() => {
    let activeApps = 0;
    for (const topic of CATALOG_TOPICS) {
      for (const a of topic.animations) {
        if (!a.isDraft) activeApps++;
      }
      for (const l of topic.labs) {
        if (!l.isDraft) activeApps++;
      }
    }
    return {
      totalTopics: CATALOG_TOPICS.length,
      totalApps: activeApps,
    };
  }, []);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleCompleted = (id: string) => {
    setCompletedTopics((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const jumpToGrade = (grade: GradeLevel) => {
    trackFilterChange('sinif', String(grade));
    setOnlyFavorites(false);
    setSelectedGrade(grade);
    document.getElementById('kutuphane')?.scrollIntoView({ behavior: 'smooth' });
  };

  const jumpToFavorites = () => {
    setSelectedGrade('all');
    setOnlyFavorites(true);
    document.getElementById('kutuphane')?.scrollIntoView({ behavior: 'smooth' });
  };

  const stepTopic = (dir: -1 | 1) => {
    if (!playerTarget?.topic) return;
    const pool =
      selectedGrade === 'all'
        ? CATALOG_TOPICS
        : CATALOG_TOPICS.filter((t) => t.grade === selectedGrade);
    if (pool.length === 0) return;

    const currentIdx = pool.findIndex((t) => t.id === playerTarget.topic!.id);
    if (currentIdx === -1) return;
    const nextIdx = (currentIdx + dir + pool.length) % pool.length;
    const nextTopic = pool[nextIdx];
    const nextMode: 'animation' | 'lab' =
      nextTopic.animations.some((a) => !a.isDraft)
        ? 'animation'
        : nextTopic.labs.some((l) => !l.isDraft)
          ? 'lab'
          : 'animation';

    trackTopicOpen(nextTopic, nextMode, 'modal_gecis');
    setPlayerTarget({ topic: nextTopic, mode: nextMode });
  };

  const openCustomApp = (title: string, url: string, productId?: string) => {
    setPlayerTarget({
      customTitle: title,
      customUrl: url,
      customProductId: productId,
      mode: 'lab',
    });
  };

  return (
    <div className="warm-studio-bg min-h-screen overflow-x-hidden text-[var(--text-primary)]">
      <Navbar
        topics={CATALOG_TOPICS}
        favoritesCount={favorites.length}
        onJumpToFavorites={jumpToFavorites}
        onSelectGrade={setSelectedGrade}
        onOpenTopic={(topic: TopicModule, mode: 'animation' | 'lab') =>
          setPlayerTarget({ topic, mode })
        }
        onOpenAppUrl={openCustomApp}
        onOpenUsageModal={() => setIsUsageModalOpen(true)}
        onOpenLiveShowcase={() => handleOpenLiveShowcase(true, 'menu')}
      />

      <main>
        <Hero
          topics={CATALOG_TOPICS}
          totalTopics={stats.totalTopics}
          totalApps={stats.totalApps}
          showcaseTopic={showcaseState.topic}
          showcaseTabs={showcaseState.tabs}
          showcaseNonce={showcaseState.nonce}
          onSelectShowcaseTopic={handleSelectShowcaseTopic}
          onShuffleShowcase={() => handleOpenLiveShowcase(false, 'degistir')}
          onSelectGrade={jumpToGrade}
          onOpenTopic={(topic: TopicModule, mode: 'animation' | 'lab') =>
            setPlayerTarget({ topic, mode })
          }
        />

        <LibraryExplorer
          topics={CATALOG_TOPICS}
          selectedGrade={selectedGrade}
          onChangeGrade={setSelectedGrade}
          favorites={favorites}
          onlyFavorites={onlyFavorites}
          onToggleOnlyFavorites={setOnlyFavorites}
          onToggleFavorite={toggleFavorite}
          completedTopics={completedTopics}
          onToggleCompleted={toggleCompleted}
          onOpenTopic={(topic: TopicModule, mode: 'animation' | 'lab') =>
            setPlayerTarget({ topic, mode })
          }
        />

        <ProductsShowcase onOpenAppUrl={openCustomApp} />

        <UsageGuideSection />
      </main>

      <AboutFooter
        onSelectGrade={jumpToGrade}
        onOpenUsageModal={() => setIsUsageModalOpen(true)}
        onOpenLiveShowcase={() => handleOpenLiveShowcase(true, 'menu')}
      />

      <UsageGuideModal
        isOpen={isUsageModalOpen}
        onClose={() => setIsUsageModalOpen(false)}
      />

      <StudioPlayerModal
        target={playerTarget}
        favorites={favorites}
        onToggleFavorite={toggleFavorite}
        completedTopics={completedTopics}
        onToggleCompleted={toggleCompleted}
        onClose={() => setPlayerTarget(null)}
        onStepTopic={stepTopic}
      />

      <AssignmentPlaylistModal
        playlist={activePlaylist}
        onClose={() => setActivePlaylist(null)}
      />
    </div>
  );
}

export default App;
