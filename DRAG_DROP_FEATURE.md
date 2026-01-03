# Drag-and-Drop Feature Documentation

## Overview
The NOC Dashboard now supports drag-and-drop functionality for the **Topology** and **Analytics** tabs, allowing users to customize the card/chart layout according to their preferences.

## Features

### Topology Tab
- **Card Rearrangement**: Drag topology department cards to reorder them
- **Default Sorting**: Cards are sorted by severity by default (Critical → Warning → Good)
- **Manual Override**: Your custom arrangement overrides the default sort
- **Persistent Layout**: Your layout is saved to localStorage per organization

### Analytics Tab
- **Chart Rearrangement**: Drag analytics charts to customize your view
- **Default Order**: 
  1. Alarm Distribution
  2. System Availability
  3. Resource Utilization Ranges
  4. Top 5 Affected Departments
  5. Alarm Trend Over Time
- **Flexible Layout**: Works with the 2-column grid (full-width charts adapt automatically)
- **Persistent Layout**: Your layout is saved to localStorage per organization

## How to Use

### Dragging Cards/Charts
1. **Hover** over a card or chart
2. **Locate** the drag handle icon (⋮⋮) in the top-right corner
   - The handle appears semi-transparent on hover
   - It becomes fully visible when you hover directly over it
3. **Click and hold** the drag handle
4. **Drag** to the desired position
5. **Release** to drop the card in its new position

### Visual Feedback
- **Drag Handle**: Appears on hover (⋮⋮ icon)
- **During Drag**: 
  - Card becomes semi-transparent (50% opacity)
  - Card scales up slightly (1.02x)
  - Blue glow effect around the card
  - Smooth animations (150-200ms transitions)
- **Cursor Changes**: 
  - Grab cursor when hovering over handle
  - Grabbing cursor while dragging

### Resetting to Default
To reset the layout to default:
1. Open browser DevTools (F12)
2. Go to Console
3. Run: `localStorage.removeItem('noc_MCE_topologyCardOrder')` (for Topology)
4. Run: `localStorage.removeItem('noc_MCE_analyticsChartOrder')` (for Analytics)
5. Refresh the page

Replace `MCE` with your organization name if different.

## Technical Details

### Implementation
- **Library**: @dnd-kit (v6.3.1)
  - `@dnd-kit/core`: Core drag-and-drop functionality
  - `@dnd-kit/sortable`: Sortable list behavior
  - `@dnd-kit/utilities`: CSS transform utilities
- **Activation Distance**: 8px (prevents accidental drags)
- **Collision Detection**: Closest center algorithm
- **Storage**: localStorage with organization-specific keys

### localStorage Keys
- Topology: `noc_{organization}_topologyCardOrder`
- Analytics: `noc_{organization}_analyticsChartOrder`

### State Management
- Order arrays stored in React state
- Synchronized with localStorage on every change
- Auto-loads saved order on component mount
- Falls back to default order if no saved data

### Performance
- Smooth 150-200ms CSS transitions
- GPU-accelerated transforms
- Minimal re-renders using React.useMemo
- No impact on data fetching or updates

## Browser Compatibility
- Chrome 90+ ✅
- Firefox 88+ ✅
- Safari 14+ ✅
- Edge 90+ ✅

## Accessibility
- **Keyboard Support**: Cards can be reordered using keyboard (built into @dnd-kit)
- **Screen Readers**: Drag handles have proper ARIA labels
- **Visual Indicators**: Clear hover and active states

## Known Limitations
1. **Mobile**: Touch support is functional but optimized for desktop use
2. **Per-Organization**: Layout is saved per organization (not global)
3. **No Undo**: No built-in undo feature (clear localStorage to reset)

## Future Enhancements
- Export/Import layouts
- Preset layout templates
- Global undo/redo functionality
- Mobile-optimized drag gestures
