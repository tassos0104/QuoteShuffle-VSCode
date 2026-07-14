import React, { useState, useEffect, useRef, useMemo } from "react";
import { Quote, Category, QUOTE_FONTS, QuoteFont } from "../types";
import { ShieldAlert, Trash2, RotateCcw, Search, Filter, ArrowLeft, BookOpen, ThumbsDown, ThumbsUp, Play, Type, Plus, Star, Copy, History, Pencil, GripVertical } from "lucide-react";
import { renderFormattedText, stripFormatTags, isGreekText } from "../utils/textFormatter";

interface AdminPanelProps {
  categories: Category[];
  quotes: Quote[];
  onDeleteQuote: (id: string) => void;
  onRateQuote: (id: string, rating: 'up' | 'down' | null) => void;
  onClearAllFlagged?: () => void;
  onPlayThumbsUpSlideshow?: () => void;
  selectedFontId?: string;
  onSelectFontId?: (id: string) => void;
  selectedGreekFontId?: string;
  onSelectGreekFontId?: (id: string) => void;
  previewEn?: string;
  previewEl?: string;
  fonts?: QuoteFont[];
  onAddFont?: (newFont: QuoteFont) => void;
  onDeleteFont?: (id: string) => void;
  onResetFonts?: () => void;
  zenTextWidth?: number;
  onSelectZenTextWidth?: (width: number) => void;
  favoriteFontIds?: string[];
  onToggleFavoriteFont?: (id: string) => void;
  addedQuotesHistory?: { id: string; text: string; author: string; categoryId: string; categoryName?: string; addedAt: number }[];
  onClearAddedHistory?: () => void;
  onNavigateToQuote?: (quoteId: string, categoryId: string) => void;
  onRestoreQuote?: (id: string) => void;
  onDeleteHistoryEntries?: (ids: string[]) => void;
  onRestoreHistoryEntries?: (ids: string[]) => void;
}

export default function AdminPanel({
  categories,
  quotes,
  onDeleteQuote,
  onRateQuote,
  onClearAllFlagged,
  onPlayThumbsUpSlideshow,
  selectedFontId = "playfair-display",
  onSelectFontId,
  selectedGreekFontId = "gfs-didot",
  onSelectGreekFontId,
  previewEn = "True wisdom comes to each of us when we realize how little we understand about life, ourselves, and the world around us.",
  previewEl = "Η αληθινή σοφία έρχεται στον καθένα μας όταν συνειδητοποιήσουμε πόσο λίγο κατανοούμε τη ζωή, τον εαυτό μας και τον κόσμο γύρω μας.",
  fonts = QUOTE_FONTS,
  favoriteFontIds = [],
  onToggleFavoriteFont,
  onAddFont,
  onDeleteFont,
  onResetFonts,
  zenTextWidth = 85,
  onSelectZenTextWidth,
  addedQuotesHistory = [],
  onClearAddedHistory,
  onNavigateToQuote,
  onRestoreQuote,
  onDeleteHistoryEntries,
  onRestoreHistoryEntries,
}: AdminPanelProps) {
  const [adminTab, setAdminTab] = useState<'down' | 'up' | 'fonts' | 'history'>('down');
  const [activeFontTab, setActiveFontTab] = useState<'en' | 'el'>('en');
  const [fontSearch, setFontSearch] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("all");
  const [showClearHistoryConfirm, setShowClearHistoryConfirm] = useState(false);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState<string[]>([]);
  const [draggableHistoryId, setDraggableHistoryId] = useState<string | null>(null);
  const [isConfirmingToolbarDelete, setIsConfirmingToolbarDelete] = useState(false);
  const [lastSelectedId, setLastSelectedId] = useState<string | null>(null);

  const handleRowClick = (entryId: string, e: React.MouseEvent, isCheckboxClick = false) => {
    const target = e.target as HTMLElement;
    if (target.closest('[title*="drag"]') || target.closest('.cursor-grab') || target.closest('button')) {
      return;
    }

    const selection = window.getSelection();
    if (selection && selection.toString().length > 0) {
      return;
    }

    const isShift = e.shiftKey;
    const isCtrl = e.ctrlKey || e.metaKey;

    const currentIndex = addedQuotesHistory.findIndex((item) => item.id === entryId);
    const lastIndex = lastSelectedId ? addedQuotesHistory.findIndex((item) => item.id === lastSelectedId) : -1;

    if (isShift && lastIndex !== -1) {
      const start = Math.min(currentIndex, lastIndex);
      const end = Math.max(currentIndex, lastIndex);
      const rangeIds = addedQuotesHistory.slice(start, end + 1).map((item) => item.id);

      setSelectedHistoryIds((prev) => {
        if (isCtrl) {
          const newSelection = [...prev];
          rangeIds.forEach((id) => {
            if (!newSelection.includes(id)) {
              newSelection.push(id);
            }
          });
          return newSelection;
        } else {
          return rangeIds;
        }
      });
    } else if (isCtrl || isCheckboxClick) {
      setSelectedHistoryIds((prev) => {
        if (prev.includes(entryId)) {
          return prev.filter((id) => id !== entryId);
        } else {
          return [...prev, entryId];
        }
      });
      setLastSelectedId(entryId);
    } else {
      setSelectedHistoryIds([entryId]);
      setLastSelectedId(entryId);
    }
  };

  const selectedDeletedIds = useMemo(() => {
    return selectedHistoryIds.filter(id => !quotes.some(q => q.id === id));
  }, [selectedHistoryIds, quotes]);

  const selectedActiveIds = useMemo(() => {
    return selectedHistoryIds.filter(id => quotes.some(q => q.id === id));
  }, [selectedHistoryIds, quotes]);

  // Keep selection list updated if quotes are deleted from the history
  useEffect(() => {
    if (selectedHistoryIds.length > 0 && addedQuotesHistory) {
      const historyIds = addedQuotesHistory.map(h => h.id);
      setSelectedHistoryIds(prev => prev.filter(id => historyIds.includes(id)));
    }
  }, [addedQuotesHistory, selectedHistoryIds.length]);

  // Auto-reset confirming delete if selection of active quotes drops to 0
  useEffect(() => {
    if (selectedActiveIds.length === 0) {
      setIsConfirmingToolbarDelete(false);
    }
  }, [selectedActiveIds.length]);

  const handleHistoryDragStart = (e: React.DragEvent, entry: { id: string }) => {
    const isEntryDeleted = !quotes.some((q) => q.id === entry.id);
    if (isEntryDeleted) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.effectAllowed = "move";
    
    // Determine the list of quotes being dragged.
    // If the dragged quote is part of the multi-selection, we drag the entire selection.
    // Otherwise, we drag just this single quote.
    // Ensure we filter out any deleted quotes from the drag list.
    const draggedIds = (selectedHistoryIds.includes(entry.id)
      ? selectedHistoryIds
      : [entry.id]
    ).filter(id => quotes.some(q => q.id === id));
      
    e.dataTransfer.setData("application/json", JSON.stringify({
      type: "quotes",
      quoteIds: draggedIds,
      sourceCategoryId: "history"
    }));
    e.dataTransfer.setData("text/plain", entry.id);
  };

  const [historyContextMenu, setHistoryContextMenu] = useState<{
    x: number;
    y: number;
    visible: boolean;
    entry: { id: string; text: string; author: string; categoryId: string; categoryName?: string; addedAt: number };
    isConfirmingDelete?: boolean;
  } | null>(null);

  useEffect(() => {
    const handleGlobalClick = () => {
      setHistoryContextMenu(null);
    };
    window.addEventListener("click", handleGlobalClick);
    window.addEventListener("scroll", handleGlobalClick, { passive: true });
    return () => {
      window.removeEventListener("click", handleGlobalClick);
      window.removeEventListener("scroll", handleGlobalClick);
    };
  }, []);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newFontName, setNewFontName] = useState("");
  const [addError, setAddError] = useState("");
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fontInputRef = useRef<HTMLInputElement>(null);
  const [modalPreviewFontSize, setModalPreviewFontSize] = useState<number>(18);

  const isAlreadyInstalled = useMemo(() => {
    const nameTrimmed = newFontName.trim();
    if (!nameTrimmed) return false;
    
    let mappedName = nameTrimmed;
    const lowerName = nameTrimmed.toLowerCase();
    if (lowerName.startsWith("playwrite ")) {
      const suffix = lowerName.substring(10).trim();
      const countriesMap: Record<string, string> = {
        "new zealand": "NZ",
        "united states": "US",
        "united kingdom": "GB",
        "great britain": "GB",
        "england": "GB",
        "australia": "AU",
        "canada": "CA",
        "germany": "DE",
        "indonesia": "ID",
        "iceland": "IS",
        "italy": "IT",
        "croatia": "HR",
        "mexico": "MX",
        "norway": "NO",
        "poland": "PL",
        "romania": "RO",
        "tanzania": "TZ",
        "vietnam": "VN",
        "south africa": "ZA"
      };
      if (countriesMap[suffix]) {
        mappedName = `Playwrite ${countriesMap[suffix]}`;
      }
    }

    const fontId = mappedName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return (fonts || []).some(f => f.id === fontId);
  }, [newFontName, fonts]);

  useEffect(() => {
    if (showAddForm) {
      setTimeout(() => {
        fontInputRef.current?.focus();
      }, 50);
    }
  }, [showAddForm]);
  const [fontIdToDeleteConfirm, setFontIdToDeleteConfirm] = useState<string | null>(null);
  const [showResetFontsConfirm, setShowResetFontsConfirm] = useState(false);

  // Warning tracking for deleted custom fonts
  const [deletedFontIds, setDeletedFontIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem("quote_shuffle_deleted_font_ids");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [deletedFonts, setDeletedFonts] = useState<QuoteFont[]>(() => {
    try {
      const storedIds = localStorage.getItem("quote_shuffle_deleted_font_ids");
      const oldIds: string[] = storedIds ? JSON.parse(storedIds) : [];
      
      const storedMeta = localStorage.getItem("quote_shuffle_deleted_fonts_metadata");
      const metaList: QuoteFont[] = storedMeta ? JSON.parse(storedMeta) : [];
      
      return oldIds.map(id => {
        const found = metaList.find(f => f.id === id);
        if (found) return found;
        const name = id.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
        return {
          id,
          name,
          family: name,
          cssValue: `"${name}", Georgia, serif`,
          category: "serif",
          supportsGreek: true
        };
      });
    } catch {
      return [];
    }
  });

  const [pendingFontToInstall, setPendingFontToInstall] = useState<QuoteFont | null>(null);
  const [showInstallDeletedFontConfirm, setShowInstallDeletedFontConfirm] = useState(false);
  const [showResetWarningsConfirmModal, setShowResetWarningsConfirmModal] = useState(false);
  const [deletedFontsPreviewSize, setDeletedFontsPreviewSize] = useState<number>(18);

  const handleConfirmReinstallFont = () => {
    if (!pendingFontToInstall) return;
    
    const font = pendingFontToInstall;
    
    setDeletedFontIds((prev) => {
      const updated = prev.filter(id => id !== font.id);
      try {
        localStorage.setItem("quote_shuffle_deleted_font_ids", JSON.stringify(updated));
      } catch (e) {
        console.warn("Could not save deleted font list", e);
      }
      return updated;
    });

    setDeletedFonts((prev) => {
      const updated = prev.filter(f => f.id !== font.id);
      try {
        localStorage.setItem("quote_shuffle_deleted_fonts_metadata", JSON.stringify(updated));
      } catch (e) {
        console.warn("Could not save deleted font metadata list", e);
      }
      return updated;
    });

    // Save previous selection to restore if rejected
    setPreviousFontId(selectedFontId);
    setPreviousGreekFontId(selectedGreekFontId);
    setImportedFontId(font.id);
    setImportedFontName(font.name);

    onAddFont?.(font);
    onSelectFontId?.(font.id);
    onSelectGreekFontId?.(font.id);
    setFontSearch("");

    setShowApplyFontConfirm(true);

    setShowAddForm(false);
    setNewFontName("");
    setAddError("");
    setPendingFontToInstall(null);
    setShowInstallDeletedFontConfirm(false);
  };

  const handleCancelReinstallFont = () => {
    setPendingFontToInstall(null);
    setShowInstallDeletedFontConfirm(false);
  };

  const handleResetDeletedFontWarnings = () => {
    setDeletedFontIds([]);
    setDeletedFonts([]);
    try {
      localStorage.removeItem("quote_shuffle_deleted_font_ids");
      localStorage.removeItem("quote_shuffle_deleted_fonts_metadata");
    } catch (e) {
      console.warn("Could not reset deleted font warnings list in localStorage:", e);
    }
    setSuccessMessage("Previously deleted font warnings reset successfully!");
    setTimeout(() => setSuccessMessage(null), 4000);
    setShowResetWarningsConfirmModal(false);
  };

  const handleRemoveSingleFontWarning = (fontId: string) => {
    setDeletedFontIds((prev) => {
      const updated = prev.filter(id => id !== fontId);
      try {
        localStorage.setItem("quote_shuffle_deleted_font_ids", JSON.stringify(updated));
      } catch (e) {
        console.warn("Could not update deleted font ids in localStorage", e);
      }
      return updated;
    });

    setDeletedFonts((prev) => {
      const updated = prev.filter(f => f.id !== fontId);
      try {
        localStorage.setItem("quote_shuffle_deleted_fonts_metadata", JSON.stringify(updated));
      } catch (e) {
        console.warn("Could not update deleted fonts metadata in localStorage", e);
      }
      return updated;
    });
  };
  const [fontSort, setFontSort] = useState<'alphabetical' | 'last-added' | 'language'>('last-added');
  const [multilingualFontIds, setMultilingualFontIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem("quote_shuffle_multilingual_font_ids");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [isTempPreviewMode, setIsTempPreviewMode] = useState(false);
  const [previewFontOverrideId, setPreviewFontOverrideId] = useState<string | null>(null);

  const handleToggleMultilingual = (fontId: string) => {
    setMultilingualFontIds((prev) => {
      const updated = prev.includes(fontId) ? prev.filter(id => id !== fontId) : [...prev, fontId];
      try {
        localStorage.setItem("quote_shuffle_multilingual_font_ids", JSON.stringify(updated));
      } catch (e) {
        console.warn("Could not save multilingual font IDs", e);
      }
      return updated;
    });
  };

  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    visible: boolean;
    fontId: string;
  } | null>(null);

  const [previewFontSize, setPreviewFontSize] = useState<number>(() => {
    return Number(localStorage.getItem("quote_shuffle_preview_font_size")) || 22;
  });

  const handleIncreaseFontSize = () => {
    setPreviewFontSize(prev => {
      const next = Math.min(prev + 2, 48);
      localStorage.setItem("quote_shuffle_preview_font_size", String(next));
      return next;
    });
  };

  const handleDecreaseFontSize = () => {
    setPreviewFontSize(prev => {
      const next = Math.max(prev - 2, 12);
      localStorage.setItem("quote_shuffle_preview_font_size", String(next));
      return next;
    });
  };

  // Dynamically load ALL google fonts when the typography tab is open so they show correctly
  useEffect(() => {
    if (adminTab === 'fonts') {
      fonts.forEach((f) => {
        const fontLinkId = `google-font-${f.id}`;
        if (!document.getElementById(fontLinkId)) {
          const link = document.createElement("link");
          link.id = fontLinkId;
          link.rel = "stylesheet";
          const encodedFamily = encodeURIComponent(f.family);
          link.href = `https://fonts.googleapis.com/css2?family=${encodedFamily}&display=swap`;
          document.head.appendChild(link);
        }
      });
    }
  }, [adminTab, fonts]);

  // Dynamically load Google Fonts for deleted fonts when warning reset modal is active
  useEffect(() => {
    if (showResetWarningsConfirmModal) {
      deletedFonts.forEach((f) => {
        const fontLinkId = `google-font-deleted-${f.id}`;
        if (!document.getElementById(fontLinkId)) {
          const link = document.createElement("link");
          link.id = fontLinkId;
          link.rel = "stylesheet";
          const encodedFamily = encodeURIComponent(f.family);
          link.href = `https://fonts.googleapis.com/css2?family=${encodedFamily}&display=swap`;
          document.head.appendChild(link);
        }
      });
    }
  }, [showResetWarningsConfirmModal, deletedFonts]);

  // Keyboard navigation for fonts list (ArrowUp and ArrowDown)
  useEffect(() => {
    if (adminTab !== 'fonts') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;

      const displayedFonts = [...fonts]
        .filter((font) => activeFontTab === 'en' || font.supportsGreek)
        .filter((font) => {
          if (!fontSearch) return true;
          const query = fontSearch.toLowerCase();
          return font.name.toLowerCase().includes(query) || font.category.toLowerCase().includes(query);
        })
        .sort((a, b) => {
          if (fontSort === 'alphabetical') {
            return a.name.localeCompare(b.name);
          } else if (fontSort === 'language') {
            const aMulti = multilingualFontIds.includes(a.id);
            const bMulti = multilingualFontIds.includes(b.id);
            if (aMulti && !bMulti) return -1;
            if (!aMulti && bMulti) return 1;
            return a.name.localeCompare(b.name);
          } else {
            const indexA = fonts.indexOf(a);
            const indexB = fonts.indexOf(b);
            return indexB - indexA;
          }
        });

      if (displayedFonts.length === 0) return;

      const currentSelectedId = isTempPreviewMode
        ? previewFontOverrideId
        : (activeFontTab === 'en' ? selectedFontId : selectedGreekFontId);
      const currentIndex = displayedFonts.findIndex(f => f.id === currentSelectedId);

      let nextIndex = currentIndex;
      if (e.key === "ArrowDown") {
        nextIndex = currentIndex + 1;
        if (nextIndex >= displayedFonts.length) {
          nextIndex = 0; // Wrap around
        }
      } else if (e.key === "ArrowUp") {
        nextIndex = currentIndex - 1;
        if (nextIndex < 0) {
          nextIndex = displayedFonts.length - 1; // Wrap around
        }
      }

      if (nextIndex !== currentIndex && nextIndex >= 0 && nextIndex < displayedFonts.length) {
        e.preventDefault(); // Prevent page scrolling
        const nextFont = displayedFonts[nextIndex];
        if (isTempPreviewMode) {
          setPreviewFontOverrideId(nextFont.id);
        } else {
          if (activeFontTab === 'en') {
            onSelectFontId?.(nextFont.id);
          } else {
            onSelectGreekFontId?.(nextFont.id);
          }
        }

        // Scroll the selected font button into view
        setTimeout(() => {
          const btn = document.getElementById(`font-btn-${nextFont.id}`);
          if (btn) {
            btn.scrollIntoView({ block: "nearest", behavior: "smooth" });
          }
        }, 50);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [adminTab, activeFontTab, fontSearch, fontSort, selectedFontId, selectedGreekFontId, onSelectFontId, onSelectGreekFontId, fonts, isTempPreviewMode, previewFontOverrideId, multilingualFontIds]);

  // Automatically scroll the currently applied font button into view when entering Typography tab or switching sub-tabs
  useEffect(() => {
    if (adminTab !== 'fonts') return;
    const currentSelectedId = isTempPreviewMode
      ? previewFontOverrideId
      : (activeFontTab === 'en' ? selectedFontId : selectedGreekFontId);
    if (!currentSelectedId) return;

    const timer = setTimeout(() => {
      const btn = document.getElementById(`font-btn-${currentSelectedId}`);
      if (btn) {
        btn.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [adminTab, activeFontTab, isTempPreviewMode, previewFontOverrideId, selectedFontId, selectedGreekFontId]);

  // Close right click context menu on global click
  useEffect(() => {
    const handleGlobalClick = () => {
      if (contextMenu) {
        setContextMenu(null);
      }
    };
    window.addEventListener("click", handleGlobalClick);
    return () => {
      window.removeEventListener("click", handleGlobalClick);
    };
  }, [contextMenu]);

  // Custom confirmation states to bypass native window.confirm in sandboxed iframes
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [bulkResetConfirm, setBulkResetConfirm] = useState(false);
  const [quoteIdToDeleteConfirm, setQuoteIdToDeleteConfirm] = useState<string | null>(null);

  // States for confirming whether to apply newly imported font
  const [showApplyFontConfirm, setShowApplyFontConfirm] = useState(false);
  const [importedFontId, setImportedFontId] = useState<string | null>(null);
  const [importedFontName, setImportedFontName] = useState<string>("");
  const [previousFontId, setPreviousFontId] = useState<string>("");
  const [previousGreekFontId, setPreviousGreekFontId] = useState<string>("");

  // States for confirming applying Greek font to English as well
  const [showApplyGreekToEnglishConfirm, setShowApplyGreekToEnglishConfirm] = useState(false);
  const [targetGreekFontId, setTargetGreekFontId] = useState<string | null>(null);

  // Load dynamic font stylesheet for previewing on demand
  useEffect(() => {
    const fontIdToLoad = targetGreekFontId || importedFontId;
    if (!fontIdToLoad) return;
    
    const font = fonts.find(f => f.id === fontIdToLoad);
    if (font) {
      const fontLinkId = `google-font-preview-${font.id}`;
      if (!document.getElementById(fontLinkId)) {
        const link = document.createElement("link");
        link.id = fontLinkId;
        link.rel = "stylesheet";
        const encodedFamily = encodeURIComponent(font.family);
        link.href = `https://fonts.googleapis.com/css2?family=${encodedFamily}&display=swap`;
        document.head.appendChild(link);
      }
    }
  }, [targetGreekFontId, importedFontId, fonts]);

  // Filter quotes based on rating
  const flaggedQuotes = quotes.filter((q) => q.rating === "down");
  const thumbsUpQuotes = quotes.filter((q) => q.rating === "up");

  const activeList = adminTab === "down" ? flaggedQuotes : thumbsUpQuotes;

  // Apply search & category filters
  const filteredList = activeList.filter((q) => {
    const textToSearch = q && typeof q.text === "string" ? stripFormatTags(q.text) : "";
    const authorToSearch = q && typeof q.author === "string" ? q.author : "";
    const matchesSearch =
      textToSearch.toLowerCase().includes(searchTerm.toLowerCase()) ||
      authorToSearch.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory =
      selectedCategoryId === "all" || (q && q.categoryId === selectedCategoryId);
    return matchesSearch && matchesCategory;
  });

  const getCategoryName = (catId: string) => {
    const cat = categories.find((c) => c.id === catId);
    return cat ? cat.name : "Uncategorized";
  };

  const executeBulkDelete = () => {
    filteredList.forEach((q) => {
      onDeleteQuote(q.id);
    });
    setBulkDeleteConfirm(false);
  };

  const executeBulkReset = () => {
    filteredList.forEach((q) => {
      onRateQuote(q.id, null);
    });
    setBulkResetConfirm(false);
  };

  return (
    <div id="admin-panel-container" className="p-6 max-w-5xl mx-auto">
      {/* Segmented Inner Tab Bar */}
      <div className="flex flex-wrap sm:flex-nowrap bg-stone-100 p-1 rounded-xl border border-stone-200/60 max-w-2xl mb-6 gap-1 sm:gap-0">
        <button
          onClick={() => {
            setAdminTab('down');
            setSearchTerm("");
            setBulkDeleteConfirm(false);
            setBulkResetConfirm(false);
          }}
          className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
            adminTab === 'down'
              ? "bg-white text-red-700 shadow-xs"
              : "text-stone-500 hover:text-stone-800"
          }`}
        >
          <ThumbsDown className="w-3.5 h-3.5 fill-current" />
          <span>Flagged ({flaggedQuotes.length})</span>
        </button>
        <button
          onClick={() => {
            setAdminTab('up');
            setSearchTerm("");
            setBulkDeleteConfirm(false);
            setBulkResetConfirm(false);
          }}
          className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
            adminTab === 'up'
              ? "bg-white text-emerald-700 shadow-xs"
              : "text-stone-500 hover:text-stone-800"
          }`}
        >
          <ThumbsUp className="w-3.5 h-3.5 fill-current" />
          <span>Thumbs Up ({thumbsUpQuotes.length})</span>
        </button>
        <button
          onClick={() => {
            setAdminTab('fonts');
            setSearchTerm("");
            setBulkDeleteConfirm(false);
            setBulkResetConfirm(false);
          }}
          className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
            adminTab === 'fonts'
              ? "bg-white text-amber-700 shadow-xs"
              : "text-stone-500 hover:text-stone-800"
          }`}
        >
          <Type className="w-3.5 h-3.5 text-amber-600" />
          <span>Quote Typography</span>
        </button>
        <button
          onClick={() => {
            setAdminTab('history');
            setSearchTerm("");
            setBulkDeleteConfirm(false);
            setBulkResetConfirm(false);
          }}
          className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
            adminTab === 'history'
              ? "bg-white text-amber-700 shadow-xs"
              : "text-stone-500 hover:text-stone-800"
          }`}
        >
          <History className="w-3.5 h-3.5 text-amber-600" />
          <span>Added History ({addedQuotesHistory.length})</span>
        </button>
      </div>

      {/* Header Banner */}
      {adminTab === 'fonts' ? (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-6 mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-stone-700 font-sans font-bold">
              <Type className="w-5 h-5 text-amber-600" />
              <span className="uppercase tracking-wider text-xs">Global Settings</span>
            </div>
            <h2 className="font-serif text-2xl font-bold text-stone-900 mt-1">
              Global Quote Typography
            </h2>
            <p className="text-stone-600 text-sm mt-1 max-w-xl">
              Select a beautiful, free Google Font to apply to all quote texts throughout the application (Slideshow Player, Category List, Search Results, etc.). All choices fully support <span className="font-bold text-amber-700">Greek (Ελληνικά)</span> and Latin scripts.
            </p>
          </div>
          
          <div className="bg-white border border-stone-200 px-5 py-4 rounded-xl shadow-xs shrink-0 md:min-w-[200px] w-full md:w-auto">
            <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider block mb-2">
              Currently Selected
            </span>
            <div className="space-y-3">
              <div>
                <span className="text-[9px] uppercase tracking-wider font-semibold text-stone-400 block">English/Global Font:</span>
                <span className="text-sm font-bold text-amber-700 font-serif block truncate">
                  {fonts.find(f => f.id === selectedFontId)?.name || "Playfair Display"}
                </span>
              </div>
              <div className="border-t border-stone-100 pt-2">
                <span className="text-[9px] uppercase tracking-wider font-semibold text-stone-400 block">Greek Font (Ελληνικά):</span>
                <span className="text-sm font-bold text-emerald-700 font-serif block truncate">
                  {fonts.find(f => f.id === selectedGreekFontId)?.name || "GFS Didot"}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : adminTab === 'history' ? (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-6 mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-stone-700 font-sans font-bold">
              <History className="w-5 h-5 text-amber-600" />
              <span className="uppercase tracking-wider text-xs">Admin Audit Log</span>
            </div>
            <h2 className="font-serif text-2xl font-bold text-stone-900 mt-1">
              Added Quotes History
            </h2>
            <p className="text-stone-600 text-sm mt-1 max-w-xl">
              Below is the comprehensive audit log of all quotes manually added to the system, sorted chronologically with the most recent additions first.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 shrink-0 w-full md:w-auto">
            {addedQuotesHistory.length > 0 && onClearAddedHistory && (
              showClearHistoryConfirm ? (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200/80 p-2 rounded-xl shadow-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-red-700 px-1.5">
                    Clear entire log?
                  </span>
                  <button
                    onClick={() => {
                      onClearAddedHistory();
                      setShowClearHistoryConfirm(false);
                    }}
                    className="bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold uppercase tracking-wider py-1.5 px-3 rounded-lg cursor-pointer transition-colors shadow-2xs"
                  >
                    Yes, Clear
                  </button>
                  <button
                    onClick={() => setShowClearHistoryConfirm(false)}
                    className="bg-white border border-stone-250 hover:bg-stone-50 text-stone-700 text-[10px] font-bold uppercase tracking-wider py-1.5 px-3 rounded-lg cursor-pointer transition-colors shadow-3xs"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  id="admin-clear-history-btn"
                  onClick={() => setShowClearHistoryConfirm(true)}
                  className="flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white font-sans text-xs font-bold uppercase tracking-wider py-3 px-5 rounded-xl shadow-md cursor-pointer transition-all hover:scale-[1.02] active:scale-95 w-full sm:w-auto"
                >
                  <Trash2 className="w-3.5 h-3.5 text-white" />
                  <span>Clear History</span>
                </button>
              )
            )}

            <div className="bg-white border border-stone-200 p-4 rounded-xl shadow-xs text-center shrink-0 min-w-[140px] w-full sm:w-auto">
              <span className="block text-2xl font-mono font-bold text-amber-600">
                {addedQuotesHistory.length}
              </span>
              <span className="text-[10px] uppercase font-semibold text-stone-400 tracking-wider">
                Total Added
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-6 mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-stone-700 font-sans font-bold">
              <ShieldAlert className="w-5 h-5 text-amber-600 animate-pulse" />
              <span className="uppercase tracking-wider text-xs">Admin Dashboard</span>
            </div>
            <h2 className="font-serif text-2xl font-bold text-stone-900 mt-1">
              {adminTab === 'down' ? "Flagged Content Management" : "Highly Rated Content"}
            </h2>
            <p className="text-stone-600 text-sm mt-1 max-w-xl">
              {adminTab === 'down' ? (
                <>
                  Below are all the quotes that have received a <span className="font-semibold text-red-600">thumbs-down</span> rating during slideshows. Review them below to reset their rating or delete them permanently.
                </>
              ) : (
                <>
                  Below are all the quotes that have received a <span className="font-semibold text-emerald-600">thumbs-up</span> rating. Review your favorites, reset their rating, or play them in a dedicated slideshow.
                </>
              )}
            </p>
          </div>

          {/* Highlight counter & Play button */}
          <div className="flex flex-col sm:flex-row items-center gap-4 shrink-0 w-full md:w-auto">
            {adminTab === 'up' && thumbsUpQuotes.length > 0 && onPlayThumbsUpSlideshow && (
              <button
                id="admin-play-thumbs-up-slideshow"
                onClick={onPlayThumbsUpSlideshow}
                className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-sans text-xs font-bold uppercase tracking-wider py-3 px-5 rounded-xl shadow-md cursor-pointer transition-all hover:scale-[1.02] active:scale-95 w-full sm:w-auto"
              >
                <Play className="w-3.5 h-3.5 fill-current text-white" />
                <span>Play Slideshow</span>
              </button>
            )}

            <div className="bg-white border border-stone-200 p-4 rounded-xl shadow-xs text-center shrink-0 min-w-[140px] w-full sm:w-auto">
              <span className={`block text-2xl font-mono font-bold ${adminTab === 'down' ? 'text-red-600' : 'text-emerald-600'}`}>
                {adminTab === 'down' ? flaggedQuotes.length : thumbsUpQuotes.length}
              </span>
              <span className="text-[10px] uppercase font-semibold text-stone-400 tracking-wider">
                {adminTab === 'down' ? 'Total Flagged' : 'Total Favorited'}
              </span>
            </div>
          </div>
        </div>
      )}

       {/* Tab Content Display */}
      {adminTab === 'fonts' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in mb-8">
          {/* Left Panel: Font Cards Selection List (One Column) */}
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-6 lg:self-start">
            {/* Add Font & Reset Defaults Header Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(!showAddForm)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-sans text-xs font-bold rounded-xl shadow-xs cursor-pointer transition-all shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Google Font
              </button>

              {deletedFontIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowResetWarningsConfirmModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-red-200 hover:border-red-500 hover:text-red-700 bg-red-50/50 text-red-600 font-sans text-xs font-semibold rounded-xl shadow-3xs cursor-pointer transition-all hover:bg-red-50 shrink-0"
                  title="Review and clear the list of deleted fonts to reset warning reminders when re-installing them"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-red-500" />
                  Reset Warnings ({deletedFontIds.length})
                </button>
              )}

              {showResetFontsConfirm ? (
                <div className="flex items-center gap-1.5 bg-stone-100 px-2 py-1.5 border border-stone-250 rounded-xl">
                  <span className="text-[10px] font-semibold text-stone-500">Reset?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetFonts?.();
                      setShowResetFontsConfirm(false);
                    }}
                    className="text-[9px] bg-amber-600 hover:bg-amber-700 text-white font-bold px-2 py-0.5 rounded-lg cursor-pointer transition-colors"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowResetFontsConfirm(false)}
                    className="text-[9px] bg-stone-250 hover:bg-stone-300 text-stone-700 font-bold px-2 py-0.5 rounded-lg cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowResetFontsConfirm(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-stone-200 hover:border-amber-500 hover:text-amber-850 bg-white text-stone-600 font-sans text-xs font-semibold rounded-xl shadow-3xs cursor-pointer transition-all hover:bg-stone-50 shrink-0"
                  title="Restore default Google Fonts list"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Defaults
                </button>
              )}
            </div>

            {successMessage && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold px-3 py-2 rounded-xl animate-fade-in text-left">
                {successMessage}
              </div>
            )}

            {/* Collapsible Add Font Form */}
            {showAddForm && (
              <div className="bg-stone-50 border border-stone-250 rounded-2xl p-4 space-y-3 shadow-3xs animate-fade-in text-left">
                <h4 className="text-xs font-bold text-stone-800 uppercase tracking-wider">Import Google Font</h4>
                <p className="text-[10px] text-stone-500 leading-normal">
                  Find the exact font name on <a href="https://fonts.google.com/" target="_blank" rel="noopener noreferrer" className="text-amber-700 underline font-semibold">fonts.google.com</a>.
                </p>
                
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">Font Family Name</label>
                  <input
                    ref={fontInputRef}
                    type="text"
                    value={newFontName}
                    onChange={(e) => {
                      setNewFontName(e.target.value);
                      setAddError("");
                    }}
                    placeholder="e.g. Space Grotesk"
                    className={`w-full px-3 py-1.5 text-xs bg-white border rounded-xl focus:outline-none focus:ring-1 transition-all ${
                      isAlreadyInstalled
                        ? "text-red-600 border-red-300 focus:border-red-500 focus:ring-red-500"
                        : "text-stone-850 border-stone-250 focus:border-amber-600 focus:ring-amber-600"
                    }`}
                  />
                  {isAlreadyInstalled && (
                    <p className="text-[10px] text-red-650 font-bold animate-fade-in mt-1">This font is already installed!</p>
                  )}
                </div>

                {addError && !isAlreadyInstalled && (
                  <p className="text-[10px] text-red-600 font-bold">{addError}</p>
                )}

                <div className="flex items-center justify-end gap-2 pt-1 font-sans">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddForm(false);
                      setNewFontName("");
                      setAddError("");
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-stone-500 hover:text-stone-850 cursor-pointer rounded-lg hover:bg-stone-100 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nameTrimmed = newFontName.trim();
                      if (!nameTrimmed) {
                        setAddError("Font name is required");
                        return;
                      }

                      // Check if it's a Playwrite font and map country names to ISO codes
                      let mappedName = nameTrimmed;
                      const lowerName = nameTrimmed.toLowerCase();
                      if (lowerName.startsWith("playwrite ")) {
                        const suffix = lowerName.substring(10).trim();
                        const countriesMap: Record<string, string> = {
                          "new zealand": "NZ",
                          "united states": "US",
                          "united kingdom": "GB",
                          "great britain": "GB",
                          "england": "GB",
                          "australia": "AU",
                          "canada": "CA",
                          "germany": "DE",
                          "indonesia": "ID",
                          "iceland": "IS",
                          "italy": "IT",
                          "croatia": "HR",
                          "mexico": "MX",
                          "norway": "NO",
                          "poland": "PL",
                          "romania": "RO",
                          "tanzania": "TZ",
                          "vietnam": "VN",
                          "south africa": "ZA"
                        };
                        if (countriesMap[suffix]) {
                          mappedName = `Playwrite ${countriesMap[suffix]}`;
                        }
                      }

                      const fontId = mappedName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                      if (fonts.some(f => f.id === fontId)) {
                        setAddError(`Font "${mappedName}" already exists`);
                        return;
                      }

                      const cssValue = `"${mappedName}", Georgia, serif`;

                      const newFont: QuoteFont = {
                        id: fontId,
                        name: mappedName,
                        family: mappedName,
                        cssValue,
                        category: "serif",
                        supportsGreek: true
                      };

                      // Check if this font was previously deleted
                      if (deletedFontIds.includes(fontId)) {
                        setPendingFontToInstall(newFont);
                        setShowInstallDeletedFontConfirm(true);
                        return;
                      }

                      // Save previous selection to restore if rejected
                      setPreviousFontId(selectedFontId);
                      setPreviousGreekFontId(selectedGreekFontId);
                      setImportedFontId(fontId);
                      setImportedFontName(mappedName);

                      onAddFont?.(newFont);
                      onSelectFontId?.(fontId);
                      onSelectGreekFontId?.(fontId);
                      setFontSearch("");

                      setShowApplyFontConfirm(true);

                      setShowAddForm(false);
                      setNewFontName("");
                      setAddError("");

                      // Scroll to the newly added font
                      setTimeout(() => {
                        const btn = document.getElementById(`font-btn-${fontId}`);
                        if (btn) {
                          btn.scrollIntoView({ block: "center", behavior: "smooth" });
                        }
                      }, 150);
                    }}
                    disabled={isAlreadyInstalled}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                      isAlreadyInstalled
                        ? "bg-stone-200 text-stone-400 cursor-not-allowed"
                        : "bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
                    }`}
                  >
                    Import Font
                  </button>
                </div>
              </div>
            )}

            {/* Language Sub-Tabs */}
            <div className="flex bg-stone-100 p-1 rounded-xl border border-stone-200 text-xs font-semibold select-none">
              <button
                type="button"
                onClick={() => setActiveFontTab('en')}
                className={`flex-1 py-1.5 rounded-lg text-center transition-all cursor-pointer ${
                  activeFontTab === 'en'
                    ? "bg-white text-stone-900 shadow-3xs"
                    : "text-stone-500 hover:text-stone-800"
                }`}
              >
                English Fonts
              </button>
              <button
                type="button"
                onClick={() => setActiveFontTab('el')}
                className={`flex-1 py-1.5 rounded-lg text-center transition-all cursor-pointer ${
                  activeFontTab === 'el'
                    ? "bg-white text-stone-900 shadow-3xs"
                    : "text-stone-500 hover:text-stone-800"
                }`}
              >
                Greek Fonts (Ελληνικά)
              </button>
            </div>
            
            {/* Font Search & Sort Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="relative sm:col-span-2">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Search className="h-3.5 w-3.5 text-stone-400" />
                </span>
                <input
                  type="text"
                  value={fontSearch}
                  onChange={(e) => setFontSearch(e.target.value)}
                  placeholder="Search font by name..."
                  className="w-full pl-9 pr-8 py-2 text-xs bg-stone-50 border border-stone-250 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-600 focus:border-amber-600 transition-all placeholder-stone-400 text-stone-850"
                />
                {fontSearch && (
                  <button
                    type="button"
                    onClick={() => setFontSearch("")}
                    className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-stone-450 hover:text-stone-700 font-sans text-xs font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="relative">
                <select
                  value={fontSort}
                  onChange={(e) => setFontSort(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs bg-stone-50 border border-stone-250 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-600 focus:border-amber-600 text-stone-850 cursor-pointer font-sans font-semibold appearance-none pr-8"
                >
                  <option value="last-added">Order: Last Added</option>
                  <option value="alphabetical">Order: Alphabetical</option>
                  <option value="language">Order: Language</option>
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center pr-2.5 pointer-events-none text-stone-400">
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                    <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Same Font Preview Mode Switch */}
            <div className="flex items-center justify-between bg-amber-500/5 border border-amber-500/20 rounded-2xl p-3.5 select-none text-xs gap-4">
              <div className="flex flex-col gap-0.5 text-left">
                <span className="font-bold text-stone-800">Same Font Preview Mode</span>
                <span className="text-[10px] text-stone-500 leading-normal">See clicked font in both English & Greek previews without applying</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextMode = !isTempPreviewMode;
                  setIsTempPreviewMode(nextMode);
                  if (nextMode) {
                    const currentSelectedId = activeFontTab === 'en' ? selectedFontId : selectedGreekFontId;
                    setPreviewFontOverrideId(currentSelectedId || fonts[0]?.id || "playfair-display");
                  } else {
                    setPreviewFontOverrideId(null);
                  }
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  isTempPreviewMode ? 'bg-amber-600' : 'bg-stone-200'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                    isTempPreviewMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between mb-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1.5 font-sans">
                <span>
                  {activeFontTab === 'en' ? "Latin/English Typography" : "Greek-Supported Typography"}
                </span>
                <span className="text-[10px] bg-amber-500/10 text-amber-800 font-bold px-2 py-0.5 rounded-full font-mono">
                  {
                    (() => {
                      const displayedFonts = fonts
                        .filter((font) => activeFontTab === 'en' || font.supportsGreek)
                        .filter((font) => {
                          if (!fontSearch) return true;
                          const query = fontSearch.toLowerCase();
                          return font.name.toLowerCase().includes(query) || font.category.toLowerCase().includes(query);
                        });
                      return displayedFonts.length;
                    })()
                  } Fonts
                </span>
              </h3>
            </div>

            <div className="flex flex-col gap-3 max-h-[500px] lg:max-h-[60vh] xl:max-h-[65vh] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-stone-200">
              {(() => {
                const displayedFonts = [...fonts]
                  .filter((font) => activeFontTab === 'en' || font.supportsGreek)
                  .filter((font) => {
                    if (!fontSearch) return true;
                    const query = fontSearch.toLowerCase();
                    return font.name.toLowerCase().includes(query) || font.category.toLowerCase().includes(query);
                  })
                  .sort((a, b) => {
                    if (fontSort === 'alphabetical') {
                      return a.name.localeCompare(b.name);
                    } else if (fontSort === 'language') {
                      const aMulti = multilingualFontIds.includes(a.id);
                      const bMulti = multilingualFontIds.includes(b.id);
                      if (aMulti && !bMulti) return -1;
                      if (!aMulti && bMulti) return 1;
                      return a.name.localeCompare(b.name);
                    } else {
                      const indexA = fonts.indexOf(a);
                      const indexB = fonts.indexOf(b);
                      return indexB - indexA;
                    }
                  });

                if (displayedFonts.length === 0) {
                  return (
                    <div className="text-center py-8 text-stone-400 text-xs font-medium">
                      No matching fonts found.
                    </div>
                  );
                }

                return displayedFonts.map((font) => {
                  const isActive = isTempPreviewMode
                    ? font.id === previewFontOverrideId
                    : (activeFontTab === 'en' ? font.id === selectedFontId : font.id === selectedGreekFontId);
                  
                  const isAppliedEN = font.id === selectedFontId;
                  const isAppliedEL = font.id === selectedGreekFontId;
                  const isMultilingual = multilingualFontIds.includes(font.id);

                  return (
                    <div
                      key={font.id}
                      id={`font-btn-${font.id}`}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setContextMenu({
                          x: e.clientX,
                          y: e.clientY,
                          visible: true,
                          fontId: font.id
                        });
                      }}
                      onClick={() => {
                        if (isTempPreviewMode) {
                          setPreviewFontOverrideId(font.id);
                        } else {
                          if (activeFontTab === 'en') {
                            onSelectFontId?.(font.id);
                          } else {
                            onSelectGreekFontId?.(font.id);
                          }
                        }
                      }}
                      className={`flex flex-col text-left p-4 rounded-2xl border transition-all cursor-pointer w-full shrink-0 relative group ${
                        isActive
                          ? "bg-amber-500/5 border-amber-600 ring-2 ring-amber-500/10 shadow-xs"
                          : "bg-white hover:bg-stone-50 border-stone-200"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-3">
                        <span className="text-sm font-bold text-stone-850 font-sans">
                          {font.name}
                        </span>
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {isAppliedEN && (
                            <span className="text-[9px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.5 rounded-md border border-amber-200 select-none font-sans shrink-0">
                              EN Applied
                            </span>
                          )}
                          {isAppliedEL && (
                            <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded-md border border-emerald-200 select-none font-sans shrink-0">
                              GR Applied
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleMultilingual(font.id);
                            }}
                            className={`p-1 rounded-lg transition-all cursor-pointer select-none text-xs flex items-center justify-center ${
                              isMultilingual
                                ? "bg-amber-500/10 border border-amber-200/50 opacity-100 scale-100"
                                : "opacity-30 hover:opacity-100 hover:bg-stone-100"
                            }`}
                            title={isMultilingual ? "Marked as supporting both languages (Click to toggle)" : "Mark as supporting both languages (Click to toggle)"}
                          >
                            🇺🇸🇬🇷
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFavoriteFont?.(font.id);
                            }}
                            className={`p-1 rounded-lg transition-all cursor-pointer ${
                              favoriteFontIds.includes(font.id)
                                ? "text-amber-500 hover:bg-amber-50"
                                : "text-stone-300 hover:text-amber-500 hover:bg-stone-100"
                            }`}
                            title={favoriteFontIds.includes(font.id) ? "Remove from Favorites" : "Add to Favorites"}
                          >
                            <Star className={`w-3.5 h-3.5 ${favoriteFontIds.includes(font.id) ? "fill-amber-400" : ""}`} />
                          </button>
                          {onDeleteFont && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setFontIdToDeleteConfirm(font.id);
                              }}
                              className="p-1 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all cursor-pointer opacity-80 group-hover:opacity-100 shrink-0"
                              title={`Delete ${font.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Mini inline preview */}
                      <div
                        className="mt-auto border-t border-stone-100 pt-2.5 text-stone-600 w-full"
                        style={{ fontFamily: font.cssValue }}
                      >
                        {activeFontTab === 'en' ? previewEn : previewEl}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>

          {/* Right Panel: Live Dynamic Preview Board (Wider) */}
          <div className="lg:col-span-8">
            <div className="sticky top-6 space-y-4">
              {/* Zen Mode Text Width Preference */}
              <div className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm space-y-4 text-left select-none animate-fade-in">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <h4 className="text-sm font-bold text-stone-900 font-sans">Zen Mode Text Layout Width</h4>
                    <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider leading-none">Screen Proportion Preference</p>
                  </div>
                  <span className="text-xs font-mono font-bold bg-amber-500/10 text-amber-700 px-3 py-1 rounded-xl">
                    {zenTextWidth}%
                  </span>
                </div>

                <p className="text-xs text-stone-500 leading-relaxed font-sans">
                  Choose what percentage of the screen width the quote text is allowed to fill in Zen Mode. A larger percentage expands the horizontal area, reducing unnecessary line wraps and allowing longer paragraphs to fit beautifully without scaling the font down too small.
                </p>

                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-stone-400 font-semibold font-sans">
                    <span>Narrow (40%)</span>
                    <span>Standard (70%)</span>
                    <span>Full Width (100%)</span>
                  </div>
                  <input
                    type="range"
                    min="40"
                    max="100"
                    step="5"
                    value={zenTextWidth}
                    onChange={(e) => {
                      if (onSelectZenTextWidth) {
                        onSelectZenTextWidth(Number(e.target.value));
                      }
                    }}
                    className="w-full accent-amber-600 h-1.5 bg-stone-100 rounded-lg appearance-none cursor-pointer border border-stone-200"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Live Global Preview (Right-Click/Select Text to Format)
                </h3>
                <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-lg border border-stone-200/60 shadow-3xs select-none">
                  <button
                    onClick={handleDecreaseFontSize}
                    className="px-2 py-1 text-xs font-bold text-stone-600 hover:text-stone-900 hover:bg-white rounded-md transition-all cursor-pointer border border-transparent hover:border-stone-200/50"
                    title="Decrease Font Size (A-)"
                  >
                    A-
                  </button>
                  <span className="text-[10px] font-mono font-bold text-stone-400 px-1">{previewFontSize}px</span>
                  <button
                    onClick={handleIncreaseFontSize}
                    className="px-2 py-1 text-xs font-bold text-stone-600 hover:text-stone-900 hover:bg-white rounded-md transition-all cursor-pointer border border-transparent hover:border-stone-200/50"
                    title="Increase Font Size (A+)"
                  >
                    A+
                  </button>
                </div>
              </div>

              <div className="bg-white border border-stone-200 rounded-3xl p-8 shadow-md relative overflow-hidden">
                {(() => {
                  const previewEnFont = isTempPreviewMode 
                    ? (fonts.find((f) => f.id === previewFontOverrideId) || fonts.find((f) => f.id === selectedFontId) || QUOTE_FONTS[0])
                    : (fonts.find((f) => f.id === selectedFontId) || QUOTE_FONTS[0]);

                  const previewElFont = isTempPreviewMode
                    ? (fonts.find((f) => f.id === previewFontOverrideId) || fonts.find((f) => f.id === selectedGreekFontId) || QUOTE_FONTS[0])
                    : (fonts.find((f) => f.id === selectedGreekFontId) || QUOTE_FONTS[0]);

                  return (
                    <>
                      {isTempPreviewMode && (
                        <div className="mb-6 -mt-2 p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs select-none">
                          <div className="flex items-center gap-2">
                            <span className="flex h-2 w-2 relative">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                            </span>
                            <span className="font-bold text-stone-800 font-sans">
                              Same Font Previewing: <span className="underline italic">{(fonts.find((f) => f.id === previewFontOverrideId) || fonts[0])?.name}</span>
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (previewFontOverrideId) {
                                  onSelectFontId?.(previewFontOverrideId);
                                }
                              }}
                              className="bg-white hover:bg-stone-50 text-stone-700 hover:text-stone-900 border border-stone-200 px-2.5 py-1 rounded-xl transition-all font-semibold font-sans cursor-pointer shadow-3xs"
                            >
                              Apply to English
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (previewFontOverrideId) {
                                  onSelectGreekFontId?.(previewFontOverrideId);
                                }
                              }}
                              className="bg-stone-900 hover:bg-stone-800 text-white px-2.5 py-1 rounded-xl transition-all font-semibold font-sans cursor-pointer shadow-sm"
                            >
                              Apply to Greek
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Visual quote mark decoration */}
                      <div
                        className="absolute top-4 left-6 text-[120px] font-black select-none pointer-events-none leading-none opacity-[0.06] text-stone-900"
                        style={{ fontFamily: previewEnFont.cssValue }}
                      >
                        “
                      </div>

                      <div className="relative z-10 space-y-8 mx-auto transition-all duration-300" style={{ maxWidth: `${zenTextWidth}%` }}>
                        {/* English quote body preview */}
                        <div>
                          <span className="text-[9px] uppercase font-bold tracking-widest text-stone-400 block mb-2 font-sans select-none">
                            English Preview
                          </span>
                          <blockquote
                            data-quote-id="preview-en"
                            className="text-stone-850 leading-relaxed font-medium selection:bg-amber-200/80 cursor-text"
                            style={{
                              fontFamily: previewEnFont.cssValue,
                              fontSize: `${previewFontSize}px`
                            }}
                          >
                            "{renderFormattedText(previewEn)}"
                          </blockquote>
                        </div>

                        {/* Divider */}
                        <div className="border-t border-stone-100" />

                        {/* Greek quote body preview */}
                        <div>
                          <span className="text-[9px] uppercase font-bold tracking-widest text-stone-400 block mb-2 font-sans select-none">
                            Greek Preview (Ελληνικά)
                          </span>
                          <blockquote
                            data-quote-id="preview-el"
                            className="text-stone-850 leading-relaxed font-medium selection:bg-amber-200/80 cursor-text"
                            style={{
                              fontFamily: previewElFont.cssValue,
                              fontSize: `${previewFontSize}px`
                            }}
                          >
                            "{renderFormattedText(previewEl)}"
                          </blockquote>
                        </div>

                        {/* Attribution */}
                        <div className="border-t border-stone-100/60 pt-4 flex justify-between items-center text-[11px] text-stone-400 font-sans select-none">
                          <span className="font-semibold uppercase tracking-wider">— Socrates / Σωκράτης</span>
                          <span className="italic bg-stone-100 text-stone-600 px-2.5 py-0.5 rounded-full capitalize">
                            {(isTempPreviewMode ? (fonts.find((f) => f.id === previewFontOverrideId) || QUOTE_FONTS[0]) : (fonts.find((f) => f.id === (activeFontTab === 'en' ? selectedFontId : selectedGreekFontId)) || QUOTE_FONTS[0]))?.category} Style
                          </span>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Scope isolation advisory */}
              <div className="bg-stone-100 border border-stone-200/50 p-4 rounded-2xl text-[11px] text-stone-500 leading-normal font-sans shadow-2xs select-none">
                <p className="font-semibold text-stone-700 mb-1">Scope Isolation Policy</p>
                As requested, this setting applies <span className="font-semibold">exclusively</span> to the quote bodies (the actual texts). All user interface labels, action buttons, category panels, and author attributions will retain the ultra-legible system font <span className="font-medium">Inter</span> to ensure perfect navigation ergonomics.
              </div>
            </div>
          </div>
        </div>
      ) : adminTab === 'history' ? (
        addedQuotesHistory.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-2xl p-16 text-center shadow-xs">
            <div className="w-16 h-16 bg-stone-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-stone-100 animate-fade-in">
              <History className="w-6 h-6 text-stone-400" />
            </div>
            <h3 className="font-serif text-lg font-bold text-stone-800 mb-1">
              No History Recorded
            </h3>
            <p className="text-stone-500 text-sm max-w-md mx-auto">
              Your audit history is empty. When you manually add quotes in the categories section, they will be logged here by their exact addition timestamp.
            </p>
          </div>
        ) : (
          <div className="space-y-6 animate-fade-in">
            {/* Multi-select and bulk actions toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-stone-50 border border-stone-200/85 px-4 py-3.5 rounded-2xl shadow-3xs select-none">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    const allIds = addedQuotesHistory.map(q => q.id);
                    const allSelected = allIds.every(id => selectedHistoryIds.includes(id));
                    if (allSelected) {
                      setSelectedHistoryIds([]);
                    } else {
                      setSelectedHistoryIds(allIds);
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold font-sans text-stone-700 bg-white border border-stone-250 hover:bg-stone-50 rounded-lg shadow-3xs cursor-pointer transition-colors"
                >
                  {addedQuotesHistory.every(q => selectedHistoryIds.includes(q.id)) ? "Deselect All" : "Select All"}
                </button>

                {selectedHistoryIds.length > 0 && (
                  <span className="text-[11px] font-bold text-amber-850 bg-amber-50 border border-amber-200/60 px-2.5 py-1.5 rounded-lg font-sans shadow-3xs flex items-center gap-1">
                    <span>{selectedHistoryIds.length} selected</span>
                    <span className="text-[10px] text-amber-600/80 font-medium">(grab handle to drag to sidebar folders)</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {selectedDeletedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onRestoreHistoryEntries) {
                        onRestoreHistoryEntries(selectedDeletedIds);
                      } else if (onRestoreQuote) {
                        selectedDeletedIds.forEach(id => onRestoreQuote(id));
                      }
                      setSelectedHistoryIds([]);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold font-sans text-emerald-600 hover:text-white hover:bg-emerald-600 bg-white border border-emerald-200 hover:border-emerald-600 rounded-lg shadow-3xs cursor-pointer transition-all duration-150"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore Selected ({selectedDeletedIds.length})</span>
                  </button>
                )}

                {selectedActiveIds.length > 0 && (
                  isConfirmingToolbarDelete ? (
                    <div className="flex items-center gap-2 bg-red-50/80 border border-red-200 px-3 py-1 rounded-xl shadow-3xs animate-fade-in">
                      <span className="text-[11px] font-bold text-red-700 font-sans flex items-center gap-1">
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                        <span>Confirm delete {selectedActiveIds.length} quote{selectedActiveIds.length > 1 ? "s" : ""}?</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (onDeleteHistoryEntries) {
                            onDeleteHistoryEntries(selectedActiveIds);
                          } else {
                            selectedActiveIds.forEach(id => onDeleteQuote(id));
                          }
                          setSelectedHistoryIds([]);
                          setIsConfirmingToolbarDelete(false);
                        }}
                        className="px-2.5 py-1 text-xs font-bold font-sans text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-3xs cursor-pointer transition-colors"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsConfirmingToolbarDelete(false)}
                        className="px-2.5 py-1 text-xs font-semibold font-sans text-stone-700 bg-white border border-stone-250 hover:bg-stone-50 rounded-lg shadow-3xs cursor-pointer transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setIsConfirmingToolbarDelete(true);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold font-sans text-red-600 hover:text-white hover:bg-red-600 bg-white border border-red-200 hover:border-red-600 rounded-lg shadow-3xs cursor-pointer transition-all duration-150"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Selected ({selectedActiveIds.length})</span>
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-xs divide-y divide-stone-100">
              {addedQuotesHistory.map((entry) => {
                const category = categories.find((c) => c.id === entry.categoryId);
                const categoryName = category?.name || entry.categoryName || "Unknown Category";
                const isSelected = selectedHistoryIds.includes(entry.id);
                const isDeletedInSystem = !quotes.some((q) => q.id === entry.id);
                return (
                  <div
                    key={entry.id}
                    id={`history-row-${entry.id}`}
                    draggable={!isDeletedInSystem && draggableHistoryId === entry.id}
                    onDragStart={(e) => handleHistoryDragStart(e, entry)}
                    onDragEnd={() => setDraggableHistoryId(null)}
                    onClick={(e) => handleRowClick(entry.id, e, false)}
                    className={`p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all cursor-pointer border-l-4 ${
                      isSelected
                        ? "bg-amber-50/40 border-l-amber-500"
                        : isDeletedInSystem
                        ? "bg-red-50/10 hover:bg-red-50/20 border-l-red-300"
                        : "hover:bg-stone-50/50 border-l-transparent"
                    }`}
                    title={isDeletedInSystem ? "Click to select, right-click for options." : "Click to select, right-click for options. Drag via grab handle to folders/categories on the left sidebar."}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setHistoryContextMenu({
                        x: e.clientX,
                        y: e.clientY,
                        visible: true,
                        entry,
                      });
                    }}
                  >
                    <div className="flex items-start gap-3.5 flex-1 min-w-0">
                      {/* Checkbox and drag handle container */}
                      <div className="flex items-center gap-1.5 mt-1 shrink-0 select-none">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRowClick(entry.id, e, true);
                          }}
                          onChange={() => {}}
                          className="w-4 h-4 rounded border-stone-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                        />
                        {!isDeletedInSystem && (
                          <div
                            onMouseDown={() => setDraggableHistoryId(entry.id)}
                            onMouseUp={() => setDraggableHistoryId(null)}
                            onMouseLeave={() => setDraggableHistoryId(null)}
                            className="flex items-center text-stone-300 hover:text-stone-500 transition-colors cursor-grab active:cursor-grabbing p-1"
                            title="Hold and drag to a folder/category on the left sidebar"
                          >
                            <GripVertical className="w-4 h-4" />
                          </div>
                        )}
                      </div>

                      {/* Text and metadata content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                            category 
                              ? "bg-amber-50 border-amber-200 text-amber-700" 
                              : "bg-stone-50 border-stone-200 text-stone-500"
                          }`}>
                            {categoryName}
                            {!category && <span className="ml-1.5 opacity-60 text-[8px]">(Deleted)</span>}
                          </span>
                          {isDeletedInSystem && (
                            <span className="bg-red-50 border border-red-200/60 text-red-650 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center gap-0.5 shadow-3xs animate-pulse">
                              Deleted
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-stone-400">
                            {new Date(entry.addedAt).toLocaleString()}
                          </span>
                        </div>
                        <p
                          className={`font-quote font-medium leading-relaxed text-base md:text-lg select-text cursor-text selection:bg-amber-200/80 ${
                            isDeletedInSystem ? "text-stone-400/85 line-through decoration-stone-300" : "text-stone-800"
                          }`}
                          style={{ "--quote-font": isGreekText(entry.text) ? "var(--quote-font-el)" : "var(--quote-font-en)" } as React.CSSProperties}
                        >
                          "{renderFormattedText(entry.text)}"
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3.5 pt-2 border-t border-stone-100/50">
                          <span className={`text-xs font-semibold uppercase tracking-wide ${
                            isDeletedInSystem ? "text-stone-400" : "text-stone-500"
                          }`}>
                            — {renderFormattedText(entry.author || "Unknown")}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )
      ) : activeList.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-16 text-center shadow-xs">
          <div className="w-16 h-16 bg-stone-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-stone-100">
            {adminTab === 'down' ? (
              <ThumbsDown className="w-6 h-6 text-emerald-600 rotate-180" />
            ) : (
              <ThumbsUp className="w-6 h-6 text-amber-500" />
            )}
          </div>
          <h3 className="font-serif text-lg font-bold text-stone-800 mb-1">
            {adminTab === 'down' ? "Your Library is Pristine!" : "No Favorites Yet"}
          </h3>
          <p className="text-stone-500 text-sm max-w-md mx-auto">
            {adminTab === 'down' ? (
              "There are currently zero quotes marked with a thumbs down. Any quote you downvote during slideshow play will appear here for review."
            ) : (
              "There are currently zero quotes marked with a thumbs up. Use the thumbs up button on cards during a slideshow to mark your favorites, and they will list here!"
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Controls Bar */}
          <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-col md:flex-row items-center gap-4 justify-between shadow-xs">
            {/* Search Input */}
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="admin-search-flagged"
                type="text"
                placeholder="Search text or author..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full font-sans text-sm pl-9 pr-4 py-2 border border-stone-200 rounded-xl bg-stone-50/50 hover:bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
              />
            </div>

            {/* Category Filter */}
            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
              <div className="flex items-center gap-1.5 text-xs text-stone-500 font-semibold uppercase">
                <Filter className="w-3.5 h-3.5 text-stone-400" />
                <span>Category:</span>
              </div>
              <select
                id="admin-cat-filter"
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                className="font-sans text-sm border border-stone-200 rounded-xl px-3 py-1.5 bg-stone-50 hover:bg-white focus:outline-none cursor-pointer"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              {/* Bulk Actions */}
              {filteredList.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-l border-stone-200 pl-3 ml-1">
                  {bulkResetConfirm ? (
                    <div className="flex items-center gap-1 bg-stone-50 border border-stone-200 p-1 rounded-lg">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 px-1.5">
                        {adminTab === 'down' ? "Reset All Flags?" : "Reset All Favorites?"}
                      </span>
                      <button
                        onClick={executeBulkReset}
                        className="bg-stone-950 hover:bg-emerald-700 text-white text-[10px] font-bold uppercase tracking-wider py-1 px-2 rounded-md cursor-pointer transition-colors"
                      >
                        Yes
                      </button>
                      <button
                        onClick={() => setBulkResetConfirm(false)}
                        className="bg-stone-100 hover:bg-stone-200 text-stone-600 text-[10px] font-bold uppercase tracking-wider py-1 px-2 rounded-md cursor-pointer transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : bulkDeleteConfirm ? (
                    <div className="flex items-center gap-1 bg-red-50 border border-red-200 p-1 rounded-lg">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-red-700 px-1.5">Delete All Filtered?</span>
                      <button
                        onClick={executeBulkDelete}
                        className="bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold uppercase tracking-wider py-1 px-2 rounded-md cursor-pointer transition-colors"
                      >
                        Yes, Delete
                      </button>
                      <button
                        onClick={() => setBulkDeleteConfirm(false)}
                        className="bg-stone-100 hover:bg-stone-200 text-stone-600 text-[10px] font-bold uppercase tracking-wider py-1 px-2 rounded-md cursor-pointer transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        id="bulk-reset-btn"
                        onClick={() => {
                          setBulkResetConfirm(true);
                          setBulkDeleteConfirm(false);
                        }}
                        className="flex items-center gap-1 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold py-1.5 px-3 rounded-lg transition-colors cursor-pointer"
                        title={adminTab === 'down' ? "Reset flags for filtered list" : "Reset favorites for filtered list"}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{adminTab === 'down' ? 'Reset All' : 'Reset Favs'} ({filteredList.length})</span>
                      </button>
                      <button
                        id="bulk-delete-btn"
                        onClick={() => {
                          setBulkDeleteConfirm(true);
                          setBulkResetConfirm(false);
                        }}
                        className="flex items-center gap-1 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold py-1.5 px-3 rounded-lg transition-colors cursor-pointer"
                        title="Delete permanently all filtered list"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete All ({filteredList.length})</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Table / List Grid */}
          {filteredList.length === 0 ? (
            <div className="p-8 text-center text-stone-400 font-serif border border-dashed border-stone-200 rounded-xl">
              No quotes match your current filter parameters.
            </div>
          ) : (
            <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-xs divide-y divide-stone-100">
              {filteredList.map((quote) => (
                <div
                  key={quote.id}
                  id={`quote-row-${quote.id}`}
                  className="p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-stone-50/50 transition-colors"
                >
                  {/* Left content block */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      {/* Rating Tag */}
                      {quote.rating === 'down' ? (
                        <span className="flex items-center gap-1 bg-red-50 border border-red-200 text-red-700 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
                          <ThumbsDown className="w-2.5 h-2.5 fill-current" />
                          <span>Downvoted</span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
                          <ThumbsUp className="w-2.5 h-2.5 fill-current" />
                          <span>Upvoted</span>
                        </span>
                      )}

                      {/* Category Badge */}
                      <span className="bg-stone-100 text-stone-600 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
                        {getCategoryName(quote.categoryId)}
                      </span>
                    </div>

                    <p className="font-quote text-stone-850 text-base leading-relaxed">
                      "{renderFormattedText(quote.text)}"
                    </p>
                    <span className="block text-xs font-semibold text-stone-400 mt-2 uppercase tracking-wide">
                      — {quote.author || "Unknown"}
                    </span>
                  </div>

                  {/* Actions column */}
                  <div className="flex items-center gap-2.5 self-end md:self-center shrink-0">
                    {/* Approve / Reset rating button */}
                    <button
                      onClick={() => {
                        onRateQuote(quote.id, null);
                        if (quoteIdToDeleteConfirm === quote.id) {
                          setQuoteIdToDeleteConfirm(null);
                        }
                      }}
                      className="flex items-center gap-1.5 border border-stone-200 hover:border-amber-500 hover:text-amber-850 hover:bg-amber-50 bg-white text-stone-600 font-sans text-xs font-semibold py-2 px-3.5 rounded-xl transition-all cursor-pointer shadow-2xs"
                      title={adminTab === 'down' ? "Keep quote and clear flags" : "Remove from favorites"}
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-stone-500" />
                      <span>{adminTab === 'down' ? 'Approve & Reset' : 'Remove Favorite'}</span>
                    </button>

                    {/* Delete Permanently button */}
                    {quoteIdToDeleteConfirm === quote.id ? (
                      <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 p-1.5 rounded-xl">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-red-700 px-1">Delete?</span>
                        <button
                          onClick={() => {
                            onDeleteQuote(quote.id);
                            setQuoteIdToDeleteConfirm(null);
                          }}
                          className="bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold uppercase tracking-wider py-1 px-2 rounded-md cursor-pointer transition-colors"
                        >
                          Yes
                        </button>
                        <button
                          onClick={() => setQuoteIdToDeleteConfirm(null)}
                          className="bg-stone-200 hover:bg-stone-300 text-stone-700 text-[10px] font-bold uppercase tracking-wider py-1 px-2 rounded-md cursor-pointer transition-colors"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setQuoteIdToDeleteConfirm(quote.id);
                        }}
                        className="flex items-center gap-1.5 border border-red-200 hover:border-red-500 hover:bg-red-50 hover:text-red-700 bg-white text-stone-600 font-sans text-xs font-semibold py-2 px-3.5 rounded-xl transition-all cursor-pointer shadow-2xs"
                        title="Permanently remove quote from library"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                        <span>Delete Permanently</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Floating Context Menu for Font Deletion & Options */}
      {contextMenu?.visible && (
        <div
          id="font-context-menu"
          className="fixed bg-white border border-stone-250 rounded-xl shadow-lg py-1.5 z-50 text-left min-w-[160px] animate-fade-in"
          style={{
            top: `${contextMenu.y}px`,
            left: `${contextMenu.x}px`,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Copy Font Name Option */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const fontName = fonts.find(f => f.id === contextMenu.fontId)?.name || "";
              navigator.clipboard.writeText(fontName);
              setSuccessMessage(`Font name "${fontName}" copied to clipboard!`);
              setTimeout(() => setSuccessMessage(null), 3000);
              setContextMenu(null);
            }}
            className="w-full text-left px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 hover:text-stone-900 flex items-center gap-2 cursor-pointer transition-colors border-b border-stone-100 pb-2 mb-1"
          >
            <Copy className="w-3.5 h-3.5 text-stone-500" />
            <span>Copy Font Name</span>
          </button>

          {/* Apply same font in English Option (Greek fonts tab only) */}
          {activeFontTab === 'el' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTargetGreekFontId(contextMenu.fontId);
                setShowApplyGreekToEnglishConfirm(true);
                setContextMenu(null);
              }}
              className="w-full text-left px-3.5 py-2 text-xs font-bold text-amber-700 hover:bg-amber-50 hover:text-amber-800 flex items-center gap-2 cursor-pointer transition-colors border-b border-stone-100 pb-2 mb-2"
            >
              <Type className="w-3.5 h-3.5 text-amber-500" />
              <span>Apply same font in English</span>
            </button>
          )}

          {/* Favorite Toggle Option */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavoriteFont?.(contextMenu.fontId);
              setContextMenu(null);
            }}
            className="w-full text-left px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 hover:text-stone-900 flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Star className={`w-3.5 h-3.5 ${favoriteFontIds.includes(contextMenu.fontId) ? "fill-amber-400 text-amber-500" : "text-stone-500"}`} />
            <span>
              {favoriteFontIds.includes(contextMenu.fontId) ? "Remove Favorite" : "Add to Favorites"}
            </span>
          </button>

          {onDeleteFont && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFontIdToDeleteConfirm(contextMenu.fontId);
                setContextMenu(null);
              }}
              className="w-full text-left px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 hover:text-red-700 flex items-center gap-2 cursor-pointer transition-colors border-t border-stone-100 mt-1 pt-2"
            >
              <Trash2 className="w-3.5 h-3.5 text-red-500" />
              <span>Delete Font</span>
            </button>
          )}
        </div>
      )}

      {/* Center Screen Font Deletion Confirmation Modal Overlay */}
      {fontIdToDeleteConfirm && (
        <div 
          className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center z-[200] p-4 animate-fade-in" 
          onClick={() => setFontIdToDeleteConfirm(null)}
        >
          <div 
            className="bg-white border border-stone-200 rounded-3xl p-6 max-w-sm w-full shadow-xl animate-scale-up text-left space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center shrink-0 border border-red-100">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-stone-900 font-sans">Delete Custom Font?</h4>
                <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider leading-none">Confirm Action</p>
              </div>
            </div>
            
            <p className="text-xs text-stone-600 leading-relaxed font-sans">
              Are you sure you want to delete <strong className="text-stone-900 font-semibold">"{fonts.find(f => f.id === fontIdToDeleteConfirm)?.name || "selected font"}"</strong>? This will remove it from your typography options.
            </p>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (onDeleteFont && fontIdToDeleteConfirm) {
                    const fontId = fontIdToDeleteConfirm;
                    const fontToDelete = fonts.find(f => f.id === fontId);
                    
                    setDeletedFontIds((prev) => {
                      if (!prev.includes(fontId)) {
                        const updated = [...prev, fontId];
                        try {
                          localStorage.setItem("quote_shuffle_deleted_font_ids", JSON.stringify(updated));
                        } catch (e) {
                          console.warn("Could not save deleted font to tracking list", e);
                        }
                        return updated;
                      }
                      return prev;
                    });

                    if (fontToDelete) {
                      setDeletedFonts((prev) => {
                        if (!prev.some(f => f.id === fontId)) {
                          const updated = [...prev, fontToDelete];
                          try {
                            localStorage.setItem("quote_shuffle_deleted_fonts_metadata", JSON.stringify(updated));
                          } catch (e) {
                            console.warn("Could not save deleted font metadata list:", e);
                          }
                          return updated;
                        }
                        return prev;
                      });
                    }

                    onDeleteFont(fontId);
                  }
                  setFontIdToDeleteConfirm(null);
                }}
                className="flex-1 py-2 px-3 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer transition-all text-center"
              >
                Yes, Delete
              </button>
              <button
                type="button"
                onClick={() => setFontIdToDeleteConfirm(null)}
                className="flex-1 py-2 px-3 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold rounded-xl border border-stone-200/60 cursor-pointer transition-all text-center"
              >
                No, Keep
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Center Screen Reset Deleted Font Warnings Confirmation Modal Overlay with Previews */}
      {showResetWarningsConfirmModal && (
        <div 
          className="fixed inset-0 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center z-[200] p-4 animate-fade-in"
          onClick={() => setShowResetWarningsConfirmModal(false)}
        >
          <div 
            className="bg-white border border-stone-200 rounded-3xl p-6 max-w-2xl w-full shadow-2xl animate-scale-up text-left flex flex-col max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-stone-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center shrink-0 border border-red-100">
                  <ShieldAlert className="w-5 h-5 text-red-650" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-stone-900 font-sans">Reset Font Warnings</h4>
                  <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider leading-none">History & Confirmation</p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setShowResetWarningsConfirmModal(false)} 
                className="text-stone-400 hover:text-stone-600 text-xs font-bold cursor-pointer bg-stone-50 hover:bg-stone-100 p-1.5 rounded-lg transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Subtitle/Description */}
            <div className="py-4 space-y-3">
              <p className="text-xs text-stone-600 leading-relaxed font-sans">
                You currently have <strong className="text-stone-950 font-bold">{deletedFonts.length}</strong> deleted font{deletedFonts.length !== 1 ? 's' : ''} on your warning list. When you try to re-install any of these fonts, you will receive a confirmation prompt.
              </p>
              
              {/* Text Size Slider & Reset Action */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-stone-50 p-4 rounded-2xl border border-stone-200/60">
                <div className="flex items-center gap-3 select-none flex-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 shrink-0">Preview Size:</span>
                  <div className="flex items-center gap-1.5 bg-white px-2 py-1 rounded-xl border border-stone-200/60 shadow-3xs">
                    <button
                      type="button"
                      onClick={() => setDeletedFontsPreviewSize(prev => Math.max(prev - 2, 12))}
                      disabled={deletedFontsPreviewSize <= 12}
                      className="px-2 py-0.5 text-xs font-bold text-stone-600 hover:text-stone-900 hover:bg-stone-50 rounded-md disabled:opacity-40 transition-all cursor-pointer"
                    >
                      A-
                    </button>
                    <span className="text-[10px] font-mono font-bold text-amber-800 w-8 text-center">{deletedFontsPreviewSize}px</span>
                    <button
                      type="button"
                      onClick={() => setDeletedFontsPreviewSize(prev => Math.min(prev + 2, 40))}
                      disabled={deletedFontsPreviewSize >= 40}
                      className="px-2 py-0.5 text-xs font-bold text-stone-600 hover:text-stone-900 hover:bg-stone-50 rounded-md disabled:opacity-40 transition-all cursor-pointer"
                    >
                      A+
                    </button>
                  </div>
                  <input
                    type="range"
                    min="12"
                    max="40"
                    step="2"
                    value={deletedFontsPreviewSize}
                    onChange={(e) => setDeletedFontsPreviewSize(Number(e.target.value))}
                    className="accent-amber-600 h-1.5 bg-stone-200 rounded-lg appearance-none cursor-pointer flex-1"
                  />
                </div>
              </div>
            </div>

            {/* List of deleted fonts */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1 py-1 max-h-[40vh] border-y border-stone-100 my-2">
              {deletedFonts.length === 0 ? (
                <div className="text-center py-12 text-stone-400 text-xs font-sans">
                  No deleted fonts in your history tracking list.
                </div>
              ) : (
                deletedFonts.map((font) => (
                  <div 
                    key={font.id} 
                    className="border border-stone-150 rounded-2xl p-4 bg-stone-50 hover:bg-stone-100/50 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 group"
                  >
                    <div className="space-y-2 flex-1 min-w-0 text-left">
                      <div className="flex items-center gap-2">
                        <h5 className="text-xs font-bold text-stone-850 font-sans truncate">{font.name}</h5>
                        <span className="text-[9px] bg-stone-205 text-stone-600 border border-stone-200 font-bold px-1.5 py-0.5 rounded-md capitalize font-sans select-none">
                          {font.category}
                        </span>
                      </div>
                      
                      {/* Quote Preview */}
                      <div 
                        className="text-stone-700 border-l-2 border-amber-500/30 pl-3 leading-relaxed break-words"
                        style={{ fontFamily: font.cssValue, fontSize: `${deletedFontsPreviewSize}px` }}
                      >
                        "{previewEn}"
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveSingleFontWarning(font.id)}
                      className="self-end md:self-center px-3 py-1.5 border border-red-200 hover:border-red-500 hover:bg-red-50 text-red-600 text-[11px] font-bold rounded-xl cursor-pointer transition-all shadow-3xs flex items-center gap-1 bg-white shrink-0"
                      title="Clear warning reminder for this font only"
                    >
                      <Trash2 className="w-3 h-3 text-red-500" />
                      Clear Warning
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Footer with Clear All Confirmation */}
            <div className="pt-4 flex items-center justify-between gap-4 font-sans mt-auto border-t border-stone-100">
              <span className="text-[10px] text-stone-400 font-medium max-w-sm">
                Clearing warnings means these fonts won't show warning prompts if you re-import them.
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowResetWarningsConfirmModal(false)}
                  className="py-2 px-4 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold rounded-xl border border-stone-200/65 cursor-pointer transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletedFonts.length === 0}
                  onClick={handleResetDeletedFontWarnings}
                  className="py-2 px-4 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Reset All Warnings
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Center Screen Deleted Font Re-installation Warning Modal Overlay */}
      {showInstallDeletedFontConfirm && pendingFontToInstall && (
        <div 
          className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center z-[200] p-4 animate-fade-in"
          onClick={handleCancelReinstallFont}
        >
          <div 
            className="bg-white border border-stone-200 rounded-3xl p-6 max-w-sm w-full shadow-xl animate-scale-up text-left space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center shrink-0 border border-amber-100">
                <ShieldAlert className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-stone-900 font-sans">Font Previously Deleted</h4>
                <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider leading-none">Warning Reminder</p>
              </div>
            </div>
            
            <p className="text-xs text-stone-600 leading-relaxed font-sans">
              You previously deleted the font <strong className="text-stone-900 font-semibold">"{pendingFontToInstall.name}"</strong>. Are you sure you want to install it again?
            </p>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleConfirmReinstallFont}
                className="flex-1 py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer transition-all text-center"
              >
                Yes, Install
              </button>
              <button
                type="button"
                onClick={handleCancelReinstallFont}
                className="flex-1 py-2 px-3 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold rounded-xl border border-stone-200/60 cursor-pointer transition-all text-center"
              >
                No, Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Center Screen Font Application Confirmation Modal Overlay */}
      {showApplyFontConfirm && (
        <div 
          className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center z-[200] p-4 animate-fade-in"
          onClick={() => {}}
        >
          <div 
            className="bg-white border border-stone-200 rounded-3xl p-6 max-w-md w-full shadow-xl animate-scale-up text-left space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center shrink-0 border border-amber-100">
                <Type className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-stone-900 font-sans">Apply Imported Font?</h4>
                <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider leading-none">Confirm Selection</p>
              </div>
            </div>
            
            <p className="text-xs text-stone-600 leading-relaxed font-sans">
              Would you like to apply <strong className="text-stone-900 font-semibold">"{importedFontName}"</strong> as your active font?
            </p>

            {/* Visual Preview Container */}
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/60 space-y-3 shadow-3xs">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-wider text-amber-600 block leading-none">
                  Typography Preview
                </span>
                <div className="flex items-center gap-1.5 select-none shrink-0 bg-stone-100 p-0.5 rounded-lg border border-stone-200/40">
                  <button
                    type="button"
                    onClick={() => setModalPreviewFontSize(prev => Math.max(12, prev - 2))}
                    className="w-5 h-5 flex items-center justify-center text-[10px] font-extrabold bg-white hover:bg-stone-50 text-stone-700 rounded shadow-3xs hover:text-amber-700 cursor-pointer active:scale-95 transition-all"
                    title="Decrease preview font size"
                  >
                    A-
                  </button>
                  <span className="text-[9px] font-bold text-stone-500 w-7 text-center font-mono">
                    {modalPreviewFontSize}px
                  </span>
                  <button
                    type="button"
                    onClick={() => setModalPreviewFontSize(prev => Math.min(32, prev + 2))}
                    className="w-5 h-5 flex items-center justify-center text-[10px] font-extrabold bg-white hover:bg-stone-50 text-stone-700 rounded shadow-3xs hover:text-amber-700 cursor-pointer active:scale-95 transition-all"
                    title="Increase preview font size"
                  >
                    A+
                  </button>
                </div>
              </div>
              
              <div 
                style={{ fontFamily: `"${importedFontName}", Georgia, serif` }}
                className="space-y-3 text-stone-850"
              >
                <div className="space-y-1">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-stone-400 leading-none">
                    English (Latin)
                  </p>
                  <p 
                    style={{ fontSize: `${modalPreviewFontSize}px` }}
                    className="font-medium leading-relaxed"
                  >
                    "True wisdom comes to each of us when we realize how little we understand."
                  </p>
                </div>

                <div className="border-t border-stone-200/80 my-2"></div>

                <div className="space-y-1">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-stone-400 leading-none">
                    Greek (Ελληνικά)
                  </p>
                  <p 
                    style={{ fontSize: `${modalPreviewFontSize}px` }}
                    className="font-medium leading-relaxed"
                  >
                    "Η αληθινή σοφία έρχεται στον καθένα μας όταν συνειδητοποιήσουμε πόσο λίγο κατανοούμε."
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowApplyFontConfirm(false);
                  setSuccessMessage(`Font "${importedFontName}" successfully applied!`);
                  setTimeout(() => setSuccessMessage(null), 3000);
                }}
                className="flex-1 py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer transition-all text-center"
              >
                Yes, Apply
              </button>
              <button
                type="button"
                onClick={() => {
                  // Restore previously selected fonts
                  if (onSelectFontId && previousFontId) {
                    onSelectFontId(previousFontId);
                  }
                  if (onSelectGreekFontId && previousGreekFontId) {
                    onSelectGreekFontId(previousGreekFontId);
                  }
                  setShowApplyFontConfirm(false);
                  
                  // Scroll back to the previous font button
                  const targetScrollId = activeFontTab === 'en' ? previousFontId : previousGreekFontId;
                  setTimeout(() => {
                    const btn = document.getElementById(`font-btn-${targetScrollId}`);
                    if (btn) {
                      btn.scrollIntoView({ block: "center", behavior: "smooth" });
                    }
                  }, 150);
                }}
                className="flex-1 py-2 px-3 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold rounded-xl border border-stone-200/60 cursor-pointer transition-all text-center"
              >
                No, Keep Previous
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Greek Font to English (Latin) Application Confirmation Modal Overlay */}
      {showApplyGreekToEnglishConfirm && targetGreekFontId && (
        <div 
          className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center z-[200] p-4 animate-fade-in"
          onClick={() => {
            setShowApplyGreekToEnglishConfirm(false);
            setTargetGreekFontId(null);
          }}
        >
          <div 
            className="bg-white border border-stone-200 rounded-3xl p-6 max-w-md w-full shadow-xl animate-scale-up text-left space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center shrink-0 border border-amber-100">
                <Type className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-stone-900 font-sans">Apply Font to English?</h4>
                <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider leading-none">Confirm Unified Styling</p>
              </div>
            </div>
            
            <p className="text-xs text-stone-600 leading-relaxed font-sans">
              Would you like to apply <strong className="text-stone-900 font-semibold">"{fonts.find(f => f.id === targetGreekFontId)?.name || ""}"</strong> as your active font for <strong className="text-amber-700 font-semibold">English quotes</strong> as well?
            </p>

            {/* Visual Preview Container */}
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/60 space-y-3 shadow-3xs">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-wider text-amber-600 block leading-none">
                  Typography Preview
                </span>
                <div className="flex items-center gap-1.5 select-none shrink-0 bg-stone-100 p-0.5 rounded-lg border border-stone-200/40">
                  <button
                    type="button"
                    onClick={() => setModalPreviewFontSize(prev => Math.max(12, prev - 2))}
                    className="w-5 h-5 flex items-center justify-center text-[10px] font-extrabold bg-white hover:bg-stone-50 text-stone-700 rounded shadow-3xs hover:text-amber-700 cursor-pointer active:scale-95 transition-all"
                    title="Decrease preview font size"
                  >
                    A-
                  </button>
                  <span className="text-[9px] font-bold text-stone-500 w-7 text-center font-mono">
                    {modalPreviewFontSize}px
                  </span>
                  <button
                    type="button"
                    onClick={() => setModalPreviewFontSize(prev => Math.min(32, prev + 2))}
                    className="w-5 h-5 flex items-center justify-center text-[10px] font-extrabold bg-white hover:bg-stone-50 text-stone-700 rounded shadow-3xs hover:text-amber-700 cursor-pointer active:scale-95 transition-all"
                    title="Increase preview font size"
                  >
                    A+
                  </button>
                </div>
              </div>
              
              <div 
                style={{ fontFamily: fonts.find(f => f.id === targetGreekFontId)?.cssValue || "inherit" }}
                className="space-y-3 text-stone-850"
              >
                <div className="space-y-1">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-stone-400 leading-none">
                    English (Latin)
                  </p>
                  <p 
                    style={{ fontSize: `${modalPreviewFontSize}px` }}
                    className="font-medium leading-relaxed"
                  >
                    "True wisdom comes to each of us when we realize how little we understand."
                  </p>
                </div>

                <div className="border-t border-stone-200/80 my-2"></div>

                <div className="space-y-1">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-stone-400 leading-none">
                    Greek (Ελληνικά)
                  </p>
                  <p 
                    style={{ fontSize: `${modalPreviewFontSize}px` }}
                    className="font-medium leading-relaxed"
                  >
                    "Η αληθινή σοφία έρχεται στον καθένα μας όταν συνειδητοποιήσουμε πόσο λίγο κατανοούμε."
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (onSelectFontId && targetGreekFontId) {
                    onSelectFontId(targetGreekFontId);
                  }
                  setShowApplyGreekToEnglishConfirm(false);
                  const fontName = fonts.find(f => f.id === targetGreekFontId)?.name || "";
                  setSuccessMessage(`Font "${fontName}" applied to English quotes successfully!`);
                  setTimeout(() => setSuccessMessage(null), 3000);
                  setTargetGreekFontId(null);
                }}
                className="flex-1 py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer transition-all text-center font-bold"
              >
                Yes, Apply to English
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowApplyGreekToEnglishConfirm(false);
                  setTargetGreekFontId(null);
                }}
                className="flex-1 py-2 px-3 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold rounded-xl border border-stone-200/60 cursor-pointer transition-all text-center"
              >
                No, Keep Separate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Right-click custom context menu for Added History */}
      {historyContextMenu?.visible && (
        <div
          id="history-context-menu"
          className="fixed z-[100] bg-white border border-stone-200/80 shadow-lg rounded-xl py-1 w-48 font-sans text-xs flex flex-col select-none"
          style={{
            top: `${historyContextMenu.y}px`,
            left: `${historyContextMenu.x}px`,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {historyContextMenu.isConfirmingDelete ? (
            <div className="p-3 flex flex-col gap-2">
              <span className="font-semibold text-red-700 text-[11px] uppercase tracking-wider block text-center">
                Confirm Deletion?
              </span>
              <p className="text-[10px] text-stone-500 text-center leading-tight">
                {selectedHistoryIds.includes(historyContextMenu.entry.id) && selectedHistoryIds.length > 1
                  ? `This will permanently delete all ${selectedActiveIds.length} selected quotes from the system.`
                  : "This will permanently delete this quote from the system."}
              </p>
              <div className="flex gap-2 mt-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const idsToDelete = (selectedHistoryIds.includes(historyContextMenu.entry.id) && selectedHistoryIds.length > 1)
                      ? selectedActiveIds
                      : [historyContextMenu.entry.id];
                    if (onDeleteHistoryEntries) {
                      onDeleteHistoryEntries(idsToDelete);
                    } else {
                      idsToDelete.forEach(id => onDeleteQuote(id));
                    }
                    if (selectedHistoryIds.includes(historyContextMenu.entry.id)) {
                      setSelectedHistoryIds([]);
                    }
                    setHistoryContextMenu(null);
                  }}
                  className="flex-1 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg cursor-pointer transition-colors text-center"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHistoryContextMenu((prev) => prev ? { ...prev, isConfirmingDelete: false } : null);
                  }}
                  className="flex-1 py-1.5 bg-stone-100 hover:bg-stone-250 text-stone-700 font-semibold rounded-lg cursor-pointer transition-colors text-center border border-stone-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (() => {
            const isEntryDeleted = !quotes.some((q) => q.id === historyContextMenu.entry.id);
            const isMultiSelect = selectedHistoryIds.includes(historyContextMenu.entry.id) && selectedHistoryIds.length > 1;

            if (isMultiSelect) {
              return (
                <>
                  {selectedDeletedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (onRestoreHistoryEntries) {
                          onRestoreHistoryEntries(selectedDeletedIds);
                        } else if (onRestoreQuote) {
                          selectedDeletedIds.forEach(id => onRestoreQuote(id));
                        }
                        setSelectedHistoryIds([]);
                        setHistoryContextMenu(null);
                      }}
                      className="px-3.5 py-2.5 hover:bg-emerald-50 text-emerald-600 hover:text-emerald-700 font-semibold flex items-center gap-2 transition-colors text-left cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Restore Selected ({selectedDeletedIds.length})</span>
                    </button>
                  )}
                  {selectedActiveIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setHistoryContextMenu((prev) => prev ? { ...prev, isConfirmingDelete: true } : null);
                      }}
                      className="px-3.5 py-2.5 hover:bg-red-50 text-red-600 hover:text-red-700 font-semibold flex items-center gap-2 transition-colors text-left cursor-pointer border-t border-stone-100/50"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-500" />
                      <span>Delete Selected ({selectedActiveIds.length})</span>
                    </button>
                  )}
                </>
              );
            }

            return isEntryDeleted ? (
              onRestoreQuote && (
                <button
                  type="button"
                  onClick={() => {
                    onRestoreQuote(historyContextMenu.entry.id);
                    setHistoryContextMenu(null);
                  }}
                  className="px-3.5 py-2.5 hover:bg-emerald-50 text-emerald-600 hover:text-emerald-700 font-semibold flex items-center gap-2 transition-colors text-left cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Restore Quote</span>
                </button>
              )
            ) : (
              <>
                {onNavigateToQuote && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateToQuote(historyContextMenu.entry.id, historyContextMenu.entry.categoryId);
                      setHistoryContextMenu(null);
                    }}
                    className="px-3.5 py-2.5 hover:bg-amber-50 text-stone-700 hover:text-amber-900 font-semibold flex items-center gap-2 transition-colors text-left cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-amber-600" />
                    <span>Edit in Catalog</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setHistoryContextMenu((prev) => prev ? { ...prev, isConfirmingDelete: true } : null);
                  }}
                  className="px-3.5 py-2.5 hover:bg-red-50 text-red-600 hover:text-red-700 font-semibold flex items-center gap-2 transition-colors text-left cursor-pointer border-t border-stone-100/50"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-500" />
                  <span>Delete Quote</span>
                </button>
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
}
