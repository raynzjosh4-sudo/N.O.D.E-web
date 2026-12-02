import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  Platform,
  TouchableOpacity,
  useWindowDimensions,
  RefreshControl,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AppColors } from '@/core/theme/app_theme';
import { useAppTheme } from '@/core/theme/theme_context';
import { MaterialIcon } from '@/core/widgets/material_icon';
import { HomeHeader } from '@/features/home/presentation/widgets/home_header';
import { HomeSearchBar } from '@/features/home/presentation/widgets/home_search_bar';
import { PromoBanners } from '@/features/home/presentation/widgets/promo_banners';
import { QuickSelectionsList } from '@/features/home/presentation/widgets/quick_selections_list';
import { FeaturedCategoryCard } from '@/features/home/presentation/widgets/featured_category_card';
import { PopularSection } from '@/features/home/presentation/widgets/popularsection/popular_section';
import { ProductGridSection } from '@/features/home/presentation/widgets/product_grid_section';
import { ProductDetailSidePanel } from '@/features/home/presentation/widgets/product_detail_side_panel';
import { HomeFeedShimmer } from './home/shimmer/home_feed_shimmer';
import { SearchHistoryView } from '@/features/home/presentation/widgets/search_history_view';
import { Product } from '@/features/inventory/domain/entities/product';
import { useProducts } from '@/features/inventory/context/products_context';
import { useAuth } from '@/features/auth/context/auth_context';
import { AuthPromptSheet } from '@/features/auth/presentation/widgets/auth_prompt_sheet';
import { BecomeSupplierSheet } from '@/features/profile/presentation/widgets/become_supplier_sheet';
import { BulkOrderFloatingDock } from '@/features/home/presentation/widgets/bulk_order_floating_dock';
import { useBulkCart } from '@/features/inventory/context/bulk_cart_context';
import { useScrollAppbar } from '@/core/hooks/use_scroll_appbar';

export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;
  const { colors } = useAppTheme();
  const { products, isLoading, isRefreshing, error, refreshProducts, hasMore, loadMore } = useProducts();
  const { headerCollapseStyle, onScroll: onFeedScroll } = useScrollAppbar({ headerHeight: 125 });

  const handleFeedScroll = (event: any) => {
    onFeedScroll(event);
    const { layoutMeasurement, contentOffset, contentSize } = event?.nativeEvent || {};
    if (layoutMeasurement && contentOffset && contentSize) {
      const isNearBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 350;
      if (isNearBottom && hasMore && !isLoading && !isRefreshing) {
        loadMore();
      }
    }
  };

  // Search States
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>([
    'Apple iPad Air',
    'Solar Inverter',
    'Commercial Blender',
    'Lenovo ThinkPad',
  ]);

  // Selected product for desktop Pinterest-style side panel
  const [activeSideProduct, setActiveSideProduct] = useState<Product | null>(null);

  // Persistent Bulk Cart State
  const { bulkProductIds, bulkCount, isBulkMode, toggleBulkMode, addToBulkList } = useBulkCart();

  // Authentication State
  const { user, isAuthenticated } = useAuth();
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [showBecomeSupplierModal, setShowBecomeSupplierModal] = useState(false);

  const isSupplierOrAdmin =
    (user?.role || '').toLowerCase() === 'supplier' ||
    (user?.role || '').toLowerCase() === 'admin';

  const handleSupplierBannerPress = () => {
    router.push('/posts');
  };

  // Handle Search Submission or Selection
  const handleExecuteSearch = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;

    // Add to recent searches (deduplicated, newest first)
    setRecentSearches((prev) => [
      trimmed,
      ...prev.filter((item) => item.toLowerCase() !== trimmed.toLowerCase()),
    ].slice(0, 15));

    setSearchQuery(trimmed);
    setIsSearching(false);
  };

  const handleDeleteRecent = (queryToDelete: string) => {
    setRecentSearches((prev) => prev.filter((item) => item !== queryToDelete));
  };

  const handleClearAllRecents = () => {
    setRecentSearches([]);
  };

  const handleClearActiveSearch = () => {
    setSearchQuery('');
    setIsSearching(false);
  };

  // Filter products by active search query
  const filteredProducts = searchQuery
    ? products.filter((p) => {
        const q = searchQuery.toLowerCase();
        return (
          p.name?.toLowerCase().includes(q) ||
          p.brand?.toLowerCase().includes(q) ||
          p.warehouseLoc?.toLowerCase().includes(q)
        );
      })
    : products;

  // Handle product click: on desktop open side panel; on mobile navigate full screen
  const handleProductTap = (product: Product) => {
    if (isDesktop) {
      setActiveSideProduct(product);
    } else {
      router.push(`/product/${product.id}`);
    }
  };

  // Prevent blank black screen during initial launch before products load: show skeleton shimmer
  if (isLoading && products.length === 0) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.scaffoldBackground }]}>
        <HomeFeedShimmer />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.scaffoldBackground }]}>
      <View style={[styles.container, { backgroundColor: colors.scaffoldBackground }]}>
        {/* Main Content Layout (Flex Row on Desktop when item is selected) */}
        <View style={styles.mainLayoutRow}>
          {/* ── Left / Center Waterfall Feed ── */}
          <View style={[styles.contentWrapper, activeSideProduct ? styles.contentWithPanel : null]}>
            {/* 1 & 2. Collapsible Header & Search Bar (Disappears smoothly on scroll) */}
            <Animated.View style={headerCollapseStyle}>
              {/* 1. Header */}
              <View style={styles.sectionHeader}>
                <HomeHeader
                  displayName={user?.name ?? 'Guest'}
                  isAuthenticated={isAuthenticated}
                  profilePicUrl={user?.avatarUrl}
                  hasUnreadNotifications={true}
                  onProfilePress={() => {
                    if (isAuthenticated) {
                      router.push('/profile');
                    } else {
                      setShowAuthPrompt(true);
                    }
                  }}
                  onNotificationPress={() => router.push('/notifications')}
                />
              </View>

              {/* 2. Search Bar */}
              <View style={styles.sectionSearch}>
                <HomeSearchBar
                  value={searchQuery}
                  onSearchPress={() => setIsSearching(true)}
                  onChangeText={(text) => {
                    setSearchQuery(text);
                    if (!text) {
                      setIsSearching(true);
                    }
                  }}
                  onSubmitEditing={handleExecuteSearch}
                  onFilterPress={() => router.push('/explore')}
                  onCartPress={() => {
                    if (bulkCount > 0) {
                      router.push('/product/multi-order');
                    } else {
                      toggleBulkMode();
                    }
                  }}
                />
              </View>
            </Animated.View>

            {/* ── 3. SEARCH MODE / RESULTS / NORMAL HOME FEED ── */}
            {isSearching ? (
              /* Search History & Trending Suggestions View */
              <SearchHistoryView
                recentSearches={recentSearches}
                onSelect={handleExecuteSearch}
                onDelete={handleDeleteRecent}
                onClearAll={handleClearAllRecents}
                onCancel={() => setIsSearching(false)}
              />
            ) : searchQuery.length > 0 ? (
              /* Active Search Results Feed */
              <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                onScroll={handleFeedScroll}
                scrollEventThrottle={16}
              >
                {/* Back to Explore / Search Indicator Banner */}
                <View style={[styles.searchStatusHeader, { borderBottomColor: colors.borderLight }]}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    style={styles.backToExplorePill}
                    onPress={handleClearActiveSearch}
                  >
                    <MaterialIcon
                      name="arrow_back"
                      size={16}
                      color={colors.primary}
                    />
                    <Text style={[styles.backToExploreText, { color: colors.primary }]}>Back to Explore</Text>
                  </TouchableOpacity>

                  <Text style={[styles.searchResultCount, { color: colors.onSurfaceMuted }]}>
                    {filteredProducts.length}{' '}
                    {filteredProducts.length === 1 ? 'item' : 'items'} found for "
                    <Text style={[styles.searchQueryHighlight, { color: colors.onSurface }]}>{searchQuery}</Text>"
                  </Text>
                </View>

                {/* Filtered Masonry Waterfall */}
                {filteredProducts.length > 0 ? (
                  <ProductGridSection
                    products={filteredProducts}
                    onProductPress={handleProductTap}
                  />
                ) : (
                  <View style={styles.noResultsBox}>
                    <MaterialIcon
                      name="search_off"
                      size={48}
                      color={colors.onSurfaceMuted}
                    />
                    <Text style={[styles.noResultsTitle, { color: colors.onSurface }]}>No Wholesale Items Found</Text>
                    <Text style={[styles.noResultsSubtitle, { color: colors.onSurfaceMuted }]}>
                      No verified supplier catalog matches "{searchQuery}". Try searching for brands, SKU, or broader keywords.
                    </Text>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      style={[styles.resetSearchButton, { backgroundColor: colors.primary }]}
                      onPress={handleClearActiveSearch}
                    >
                      <Text style={styles.resetSearchText}>Clear Search & Browse Feed</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </ScrollView>
            ) : (
              /* Standard Full Home Feed */
              <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                onScroll={handleFeedScroll}
                scrollEventThrottle={16}
                refreshControl={
                  <RefreshControl
                    refreshing={isRefreshing}
                    onRefresh={refreshProducts}
                    tintColor={colors.primary}
                    colors={[colors.primary]}
                  />
                }
              >
                {/* 3. Promo Banners */}
                <PromoBanners
                  isSupplierOrAdmin={isSupplierOrAdmin}
                  onPromoPress={() => router.push('/explore')}
                  onPostProductPress={handleSupplierBannerPress}
                />

                {/* 4. Quick Selections List (Suppliers) */}
                <QuickSelectionsList
                  onSeeMorePress={() => router.push('/suppliers')}
                  onSupplierPress={(supplier) =>
                    router.push({
                      pathname: '/product/[id]',
                      params: { id: 'supplier', supplierId: supplier.id },
                    })
                  }
                />

                {/* 5. Featured Category Cards Carousel */}
                <FeaturedCategoryCard
                  onCategoryPress={(cat) =>
                    router.push({
                      pathname: '/product/[id]',
                      params: { id: 'category', category: cat.id },
                    })
                  }
                  onExplorePress={(cat) =>
                    router.push({
                      pathname: '/product/[id]',
                      params: { id: 'category', category: cat.id },
                    })
                  }
                />

                {/* 6. Popular Mini-Cards */}
                <PopularSection
                  onProductPress={handleProductTap}
                  onCartPress={(p) => addToBulkList(p.id)}
                />

                {/* 7. Product Masonry Waterfall Grid with Make Bulk Order Toggle */}
                <View style={styles.feedHeaderRow}>
                  <Text style={[styles.feedSectionTitle, { color: colors.onSurface }]}>
                    All Wholesale Listings
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={toggleBulkMode}
                    style={[
                      styles.bulkModeToggle,
                      isBulkMode
                        ? { backgroundColor: colors.primary, borderColor: colors.primary }
                        : { backgroundColor: colors.cardColor, borderColor: colors.borderLight },
                    ]}
                  >
                    <MaterialIcon
                      name={isBulkMode ? 'check_circle' : 'playlist_add'}
                      size={15}
                      color={isBulkMode ? colors.onPrimary : colors.onSurface}
                    />
                    <Text
                      style={[
                        styles.bulkModeToggleText,
                        { color: isBulkMode ? colors.onPrimary : colors.onSurface },
                      ]}
                    >
                      {isBulkMode
                        ? bulkCount > 0
                          ? `Bulk List (${bulkCount})`
                          : 'Bulk Mode On'
                        : 'Make Bulk Order'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {products.length > 0 ? (
                  <ProductGridSection
                    products={products}
                    onProductPress={handleProductTap}
                  />
                ) : (
                  <View
                    style={[
                      styles.emptyFeedCard,
                      { backgroundColor: colors.cardColor, borderColor: colors.borderLight },
                    ]}
                  >
                    <MaterialIcon
                      name={error ? 'cloud_off' : 'inventory_2'}
                      size={40}
                      color={error ? colors.error : colors.onSurfaceMuted}
                    />
                    <Text style={[styles.noResultsTitle, { color: colors.onSurface }]}>
                      {error ? 'Server Is Waking Up' : 'No Wholesale Products Found'}
                    </Text>
                    <Text style={[styles.noResultsSubtitle, { color: colors.onSurfaceMuted }]}>
                      {error || 'Unable to reach the wholesale catalog right now. Please try again.'}
                    </Text>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      style={[styles.resetSearchButton, { backgroundColor: colors.primary }]}
                      onPress={refreshProducts}
                    >
                      <Text style={[styles.resetSearchText, { color: colors.onPrimary }]}>Retry</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </ScrollView>
            )}
          </View>

          {/* ── Right Pinterest-style Sticky Side Drawer (Desktop Only) ── */}
          {isDesktop && activeSideProduct && (
            <ProductDetailSidePanel
              product={activeSideProduct}
              onClose={() => setActiveSideProduct(null)}
              onViewSpecs={(p) => router.push(`/product/specs/${p.id}`)}
            />
          )}
        </View>
      </View>

      {/* ── Persistent Floating Bulk Order Dock ── */}
      <BulkOrderFloatingDock bottomInset={Platform.OS === 'ios' ? 24 : 16} />

      {/* Auth Prompt Modal Sheet */}
      <AuthPromptSheet
        visible={showAuthPrompt}
        onClose={() => setShowAuthPrompt(false)}
      />

      {/* Become Supplier Application Modal Sheet */}
      <BecomeSupplierSheet
        visible={showBecomeSupplierModal}
        onClose={() => setShowBecomeSupplierModal(false)}
        onSuccess={() => {
          setShowBecomeSupplierModal(false);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: AppColors.surfaceWhite,
    paddingTop: Platform.OS === 'android' ? 25 : 0,
  },
  container: {
    flex: 1,
    backgroundColor: AppColors.surfaceWhite,
    width: '100%',
    alignItems: 'center',
  },
  mainLayoutRow: {
    flex: 1,
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  contentWrapper: {
    width: '100%',
    maxWidth: 1400,
    flex: 1,
  },
  contentWithPanel: {
    maxWidth: 1000,
  },
  sectionHeader: {
    width: '100%',
  },
  sectionSearch: {
    width: '100%',
    maxWidth: 800,
    alignSelf: 'center',
    marginBottom: 4,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  searchStatusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(28, 27, 31, 0.06)',
    marginBottom: 10,
    flexWrap: 'wrap',
    gap: 8,
  },
  backToExplorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(18, 187, 240, 0.1)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  backToExploreText: {
    fontSize: 13,
    fontFamily: 'Outfit_700Bold',
    color: AppColors.primary,
  },
  searchResultCount: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_500Medium',
    color: 'rgba(28, 27, 31, 0.6)',
  },
  searchQueryHighlight: {
    fontFamily: 'Outfit_700Bold',
    color: AppColors.onSurface,
  },
  noResultsBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  noResultsTitle: {
    fontSize: 17,
    fontFamily: 'Outfit_700Bold',
    color: AppColors.onSurface,
    marginTop: 14,
    marginBottom: 6,
  },
  noResultsSubtitle: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans_400Regular',
    color: 'rgba(28, 27, 31, 0.5)',
    textAlign: 'center',
    maxWidth: 360,
    lineHeight: 20,
    marginBottom: 20,
  },
  resetSearchButton: {
    backgroundColor: AppColors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  resetSearchText: {
    fontSize: 13,
    fontFamily: 'Outfit_700Bold',
    color: AppColors.surfaceWhite,
  },
  feedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    marginTop: 18,
    marginBottom: 6,
    flexWrap: 'wrap',
    gap: 8,
  },
  feedSectionTitle: {
    fontSize: 15,
    fontFamily: 'Outfit_700Bold',
  },
  bulkModeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 1,
  },
  bulkModeToggleText: {
    fontSize: 12,
    fontFamily: 'Outfit_600SemiBold',
  },
  floatingBulkDock: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    maxWidth: 600,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 8,
    zIndex: 999,
  },
  floatingBulkLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  bulkCountCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#00BFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bulkCountText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  bulkDockLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  bulkDockSub: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  bulkConfigureBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#00BFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyFeedCard: {
    marginHorizontal: 16,
    marginVertical: 16,
    paddingVertical: 40,
    paddingHorizontal: 24,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bulkConfigureBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
