package application

import (
	"context"
	"strings"

	coredomain "nexora-api-rest/internal/domain"
	invdomain "nexora-api-rest/internal/inventory/domain"
)

type CreateLocationCmd struct {
	HeadquartersID    string
	SubHeadquartersID *string
	BuildingID        *string
	Name              string
	Kind              string
	Status            string
}

type UpdateLocationCmd struct {
	ID                string
	SubHeadquartersID *string
	BuildingID        *string
	Name              string
	Kind              string
	Status            string
}

type CreateCategoryCmd struct {
	Name     string
	ParentID *string
}

type CreateUnitCmd struct {
	Code           string
	Name           string
	AllowsDecimals bool
}

type CreateItemCmd struct {
	SKU          string
	Name         string
	CategoryID   string
	UnitID       string
	Kind         string
	Tracking     string
	MinStock     invdomain.Quantity
	ReorderPoint invdomain.Quantity
}

type UpdateItemCmd struct {
	ID           string
	Name         string
	CategoryID   string
	UnitID       string
	Kind         string
	Tracking     string
	MinStock     invdomain.Quantity
	ReorderPoint invdomain.Quantity
	IsActive     bool
}

type CreateSupplierCmd struct {
	Name   string
	TaxID  string
	Phone  string
	Email  string
	Status string
}

func (s *Service) CreateLocation(ctx context.Context, cmd CreateLocationCmd) (invdomain.StorageLocation, error) {
	hqID := strings.TrimSpace(cmd.HeadquartersID)
	if hqID == "" {
		if activeHQ, ok := coredomain.ActiveHeadquarterFromContext(ctx); ok {
			hqID = string(activeHQ)
		}
	}
	status := invdomain.LocationStatus(strings.TrimSpace(cmd.Status))
	if status == "" {
		status = invdomain.LocationStatusActive
	}

	now := s.clock.Now()
	loc := invdomain.StorageLocation{
		ID:                s.ids.NewID("loc"),
		HeadquartersID:    hqID,
		SubHeadquartersID: trimNullable(cmd.SubHeadquartersID),
		BuildingID:        trimNullable(cmd.BuildingID),
		Name:              strings.TrimSpace(cmd.Name),
		Kind:              invdomain.LocationKind(strings.TrimSpace(cmd.Kind)),
		Status:            status,
		CreatedBy:         s.actorID(ctx, ""),
		CreatedAt:         now,
		UpdatedAt:         now,
	}
	if err := loc.Validate(); err != nil {
		return invdomain.StorageLocation{}, err
	}
	if err := s.catalogs.ValidateLocationHierarchy(ctx, loc.HeadquartersID, loc.SubHeadquartersID, loc.BuildingID); err != nil {
		return invdomain.StorageLocation{}, err
	}
	return s.catalogs.CreateLocation(ctx, loc)
}

func (s *Service) UpdateLocation(ctx context.Context, cmd UpdateLocationCmd) (invdomain.StorageLocation, error) {
	existing, err := s.catalogs.GetLocation(ctx, cmd.ID)
	if err != nil {
		return invdomain.StorageLocation{}, err
	}
	if strings.TrimSpace(cmd.Name) != "" {
		existing.Name = strings.TrimSpace(cmd.Name)
	}
	if strings.TrimSpace(cmd.Kind) != "" {
		existing.Kind = invdomain.LocationKind(strings.TrimSpace(cmd.Kind))
	}
	if strings.TrimSpace(cmd.Status) != "" {
		existing.Status = invdomain.LocationStatus(strings.TrimSpace(cmd.Status))
	}
	if cmd.SubHeadquartersID != nil {
		existing.SubHeadquartersID = trimNullable(cmd.SubHeadquartersID)
	}
	if cmd.BuildingID != nil {
		existing.BuildingID = trimNullable(cmd.BuildingID)
	}
	existing.UpdatedAt = s.clock.Now()

	if err := existing.Validate(); err != nil {
		return invdomain.StorageLocation{}, err
	}
	if err := s.catalogs.ValidateLocationHierarchy(ctx, existing.HeadquartersID, existing.SubHeadquartersID, existing.BuildingID); err != nil {
		return invdomain.StorageLocation{}, err
	}
	return s.catalogs.UpdateLocation(ctx, existing)
}

func (s *Service) GetLocation(ctx context.Context, id string) (invdomain.StorageLocation, error) {
	return s.catalogs.GetLocation(ctx, id)
}

func (s *Service) ListLocations(ctx context.Context, hqID string) ([]invdomain.StorageLocation, error) {
	return s.catalogs.ListLocations(ctx, strings.TrimSpace(hqID))
}

func (s *Service) CreateCategory(ctx context.Context, cmd CreateCategoryCmd) (invdomain.ItemCategory, error) {
	now := s.clock.Now()
	cat := invdomain.ItemCategory{
		ID:        s.ids.NewID("cat"),
		Name:      strings.TrimSpace(cmd.Name),
		ParentID:  trimNullable(cmd.ParentID),
		CreatedBy: s.actorID(ctx, ""),
		CreatedAt: now,
		UpdatedAt: now,
	}
	if err := cat.Validate(); err != nil {
		return invdomain.ItemCategory{}, err
	}
	return s.catalogs.CreateCategory(ctx, cat)
}

func (s *Service) ListCategories(ctx context.Context) ([]invdomain.ItemCategory, error) {
	return s.catalogs.ListCategories(ctx)
}

func (s *Service) CreateUnit(ctx context.Context, cmd CreateUnitCmd) (invdomain.UnitOfMeasure, error) {
	now := s.clock.Now()
	unit := invdomain.UnitOfMeasure{
		ID:             s.ids.NewID("unit"),
		Code:           strings.ToUpper(strings.TrimSpace(cmd.Code)),
		Name:           strings.TrimSpace(cmd.Name),
		AllowsDecimals: cmd.AllowsDecimals,
		CreatedBy:      s.actorID(ctx, ""),
		CreatedAt:      now,
		UpdatedAt:      now,
	}
	if err := unit.Validate(); err != nil {
		return invdomain.UnitOfMeasure{}, err
	}
	return s.catalogs.CreateUnit(ctx, unit)
}

func (s *Service) ListUnits(ctx context.Context) ([]invdomain.UnitOfMeasure, error) {
	return s.catalogs.ListUnits(ctx)
}

func (s *Service) CreateItem(ctx context.Context, cmd CreateItemCmd) (invdomain.Item, error) {
	now := s.clock.Now()
	tracking := invdomain.ItemTracking(strings.TrimSpace(cmd.Tracking))
	if tracking == "" {
		tracking = invdomain.ItemTrackingNone
	}
	item := invdomain.Item{
		ID:           s.ids.NewID("itm"),
		SKU:          strings.ToUpper(strings.TrimSpace(cmd.SKU)),
		Name:         strings.TrimSpace(cmd.Name),
		CategoryID:   strings.TrimSpace(cmd.CategoryID),
		UnitID:       strings.TrimSpace(cmd.UnitID),
		Kind:         invdomain.ItemKind(strings.TrimSpace(cmd.Kind)),
		Tracking:     tracking,
		MinStock:     cmd.MinStock,
		ReorderPoint: cmd.ReorderPoint,
		IsActive:     true,
		CreatedBy:    s.actorID(ctx, ""),
		CreatedAt:    now,
		UpdatedAt:    now,
	}
	if err := item.Validate(); err != nil {
		return invdomain.Item{}, err
	}
	return s.catalogs.CreateItem(ctx, item)
}

func (s *Service) UpdateItem(ctx context.Context, cmd UpdateItemCmd) (invdomain.Item, error) {
	existing, err := s.catalogs.GetItem(ctx, cmd.ID)
	if err != nil {
		return invdomain.Item{}, err
	}
	if strings.TrimSpace(cmd.Name) != "" {
		existing.Name = strings.TrimSpace(cmd.Name)
	}
	if strings.TrimSpace(cmd.CategoryID) != "" {
		existing.CategoryID = strings.TrimSpace(cmd.CategoryID)
	}
	if strings.TrimSpace(cmd.UnitID) != "" {
		existing.UnitID = strings.TrimSpace(cmd.UnitID)
	}
	if strings.TrimSpace(cmd.Kind) != "" {
		existing.Kind = invdomain.ItemKind(strings.TrimSpace(cmd.Kind))
	}
	if strings.TrimSpace(cmd.Tracking) != "" {
		existing.Tracking = invdomain.ItemTracking(strings.TrimSpace(cmd.Tracking))
	}
	existing.MinStock = cmd.MinStock
	existing.ReorderPoint = cmd.ReorderPoint
	existing.IsActive = cmd.IsActive
	existing.UpdatedAt = s.clock.Now()

	if err := existing.Validate(); err != nil {
		return invdomain.Item{}, err
	}
	return s.catalogs.UpdateItem(ctx, existing)
}

func (s *Service) GetItem(ctx context.Context, id string) (invdomain.Item, error) {
	return s.catalogs.GetItem(ctx, id)
}

func (s *Service) ListItems(ctx context.Context) ([]invdomain.Item, error) {
	return s.catalogs.ListItems(ctx)
}

func (s *Service) CreateSupplier(ctx context.Context, cmd CreateSupplierCmd) (invdomain.Supplier, error) {
	now := s.clock.Now()
	status := strings.TrimSpace(cmd.Status)
	if status == "" {
		status = "active"
	}
	sup := invdomain.Supplier{
		ID:        s.ids.NewID("sup"),
		Name:      strings.TrimSpace(cmd.Name),
		TaxID:     strings.TrimSpace(cmd.TaxID),
		Phone:     strings.TrimSpace(cmd.Phone),
		Email:     strings.TrimSpace(cmd.Email),
		Status:    status,
		CreatedBy: s.actorID(ctx, ""),
		CreatedAt: now,
		UpdatedAt: now,
	}
	if err := sup.Validate(); err != nil {
		return invdomain.Supplier{}, err
	}
	return s.catalogs.CreateSupplier(ctx, sup)
}

func (s *Service) ListSuppliers(ctx context.Context) ([]invdomain.Supplier, error) {
	return s.catalogs.ListSuppliers(ctx)
}

func trimNullable(ptr *string) *string {
	if ptr == nil {
		return nil
	}
	v := strings.TrimSpace(*ptr)
	if v == "" {
		return nil
	}
	return &v
}
