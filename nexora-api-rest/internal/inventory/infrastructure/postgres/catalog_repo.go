package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	coredomain "nexora-api-rest/internal/domain"
	"nexora-api-rest/internal/inventory/application"
	invdomain "nexora-api-rest/internal/inventory/domain"
)

type CatalogRepository struct {
	pool *pgxpool.Pool
}

func NewCatalogRepository(pool *pgxpool.Pool) *CatalogRepository {
	return &CatalogRepository{pool: pool}
}

var _ application.CatalogStore = (*CatalogRepository)(nil)

func (r *CatalogRepository) ValidateLocationHierarchy(
	ctx context.Context,
	headquartersID string,
	subHeadquartersID, buildingID *string,
) error {
	db := dbFromCtx(ctx, r.pool)

	var hqExists bool
	if err := db.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM headquarters WHERE id = $1 AND deleted_at IS NULL)`,
		headquartersID,
	).Scan(&hqExists); err != nil {
		return fmt.Errorf("check headquarter existence: %w", err)
	}
	if !hqExists {
		return invdomain.NewNotFoundError("headquarter_not_found", "headquarters_id does not exist")
	}

	if subHeadquartersID != nil {
		var subHQ string
		err := db.QueryRow(ctx,
			`SELECT headquarter_id FROM sub_headquarters WHERE id = $1 AND deleted_at IS NULL`,
			*subHeadquartersID,
		).Scan(&subHQ)
		if err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				return invdomain.NewNotFoundError("sub_headquarter_not_found", "sub_headquarters_id does not exist")
			}
			return fmt.Errorf("check sub_headquarter: %w", err)
		}
		if subHQ != headquartersID {
			return invdomain.NewValidationProblem("hierarchy_mismatch", "sub_headquarters_id does not belong to headquarters_id")
		}
	}

	if buildingID != nil {
		var bHQ string
		var bSubHQ *string
		err := db.QueryRow(ctx,
			`SELECT headquarters_id, sub_headquarters_id FROM buildings WHERE id = $1 AND deleted_at IS NULL`,
			*buildingID,
		).Scan(&bHQ, &bSubHQ)
		if err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				return invdomain.NewNotFoundError("building_not_found", "building_id does not exist")
			}
			return fmt.Errorf("check building: %w", err)
		}
		if bHQ != headquartersID {
			return invdomain.NewValidationProblem("hierarchy_mismatch", "building_id does not belong to headquarters_id")
		}
		if subHeadquartersID != nil && bSubHQ != nil && *bSubHQ != *subHeadquartersID {
			return invdomain.NewValidationProblem("hierarchy_mismatch", "building_id belongs to a different sub_headquarters_id")
		}
	}
	return nil
}

func (r *CatalogRepository) CreateLocation(ctx context.Context, loc invdomain.StorageLocation) (invdomain.StorageLocation, error) {
	db := dbFromCtx(ctx, r.pool)
	err := db.QueryRow(ctx, `
		INSERT INTO storage_locations (
			id, headquarters_id, sub_headquarters_id, building_id, name, kind, status, created_by, created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
		RETURNING created_at, updated_at
	`,
		loc.ID, loc.HeadquartersID, loc.SubHeadquartersID, loc.BuildingID,
		loc.Name, string(loc.Kind), string(loc.Status), loc.CreatedBy, loc.CreatedAt, loc.UpdatedAt,
	).Scan(&loc.CreatedAt, &loc.UpdatedAt)
	if err != nil {
		if isUniqueViolation(err) {
			return invdomain.StorageLocation{}, invdomain.NewConflictError("location_duplicated", "storage location name already exists in this headquarter")
		}
		if isForeignKeyViolation(err) {
			return invdomain.StorageLocation{}, invdomain.NewValidationProblem("invalid_reference", "invalid headquarter, sub-headquarter, or building reference")
		}
		return invdomain.StorageLocation{}, fmt.Errorf("insert storage_location: %w", err)
	}
	return loc, nil
}

func (r *CatalogRepository) UpdateLocation(ctx context.Context, loc invdomain.StorageLocation) (invdomain.StorageLocation, error) {
	db := dbFromCtx(ctx, r.pool)
	err := db.QueryRow(ctx, `
		UPDATE storage_locations
		SET sub_headquarters_id = $2,
		    building_id = $3,
		    name = $4,
		    kind = $5,
		    status = $6,
		    updated_at = now()
		WHERE id = $1
		RETURNING updated_at
	`,
		loc.ID, loc.SubHeadquartersID, loc.BuildingID, loc.Name, string(loc.Kind), string(loc.Status),
	).Scan(&loc.UpdatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return invdomain.StorageLocation{}, invdomain.NewNotFoundError("location_not_found", "storage location not found")
		}
		if isUniqueViolation(err) {
			return invdomain.StorageLocation{}, invdomain.NewConflictError("location_duplicated", "storage location name already exists in this headquarter")
		}
		return invdomain.StorageLocation{}, fmt.Errorf("update storage_location: %w", err)
	}
	return loc, nil
}

func (r *CatalogRepository) GetLocation(ctx context.Context, id string) (invdomain.StorageLocation, error) {
	db := dbFromCtx(ctx, r.pool)
	var loc invdomain.StorageLocation
	var kindStr, statusStr string
	err := db.QueryRow(ctx, `
		SELECT id, headquarters_id, sub_headquarters_id, building_id, name, kind, status, created_by, created_at, updated_at
		FROM storage_locations
		WHERE id = $1
	`, id).Scan(
		&loc.ID, &loc.HeadquartersID, &loc.SubHeadquartersID, &loc.BuildingID,
		&loc.Name, &kindStr, &statusStr, &loc.CreatedBy, &loc.CreatedAt, &loc.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return invdomain.StorageLocation{}, invdomain.NewNotFoundError("location_not_found", "storage location not found")
		}
		return invdomain.StorageLocation{}, fmt.Errorf("get storage_location: %w", err)
	}
	loc.Kind = invdomain.LocationKind(kindStr)
	loc.Status = invdomain.LocationStatus(statusStr)
	return loc, nil
}

func (r *CatalogRepository) ListLocations(ctx context.Context, headquarterID string) ([]invdomain.StorageLocation, error) {
	db := dbFromCtx(ctx, r.pool)
	hq := headquarterID
	if hq == "" {
		if activeHQ, ok := coredomain.ActiveHeadquarterFromContext(ctx); ok {
			hq = string(activeHQ)
		}
	}

	query := `SELECT id, headquarters_id, sub_headquarters_id, building_id, name, kind, status, created_by, created_at, updated_at
		FROM storage_locations WHERE 1=1`
	var args []any
	if hq != "" {
		args = append(args, hq)
		query += fmt.Sprintf(" AND headquarters_id = $%d", len(args))
	}
	query += " ORDER BY name ASC"

	rows, err := db.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("list storage_locations: %w", err)
	}
	defer rows.Close()

	out := make([]invdomain.StorageLocation, 0)
	for rows.Next() {
		var loc invdomain.StorageLocation
		var kindStr, statusStr string
		if err := rows.Scan(
			&loc.ID, &loc.HeadquartersID, &loc.SubHeadquartersID, &loc.BuildingID,
			&loc.Name, &kindStr, &statusStr, &loc.CreatedBy, &loc.CreatedAt, &loc.UpdatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan storage_location: %w", err)
		}
		loc.Kind = invdomain.LocationKind(kindStr)
		loc.Status = invdomain.LocationStatus(statusStr)
		out = append(out, loc)
	}
	return out, rows.Err()
}

func (r *CatalogRepository) CreateCategory(ctx context.Context, cat invdomain.ItemCategory) (invdomain.ItemCategory, error) {
	db := dbFromCtx(ctx, r.pool)
	err := db.QueryRow(ctx, `
		INSERT INTO item_categories (id, name, parent_id, created_by, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING created_at, updated_at
	`, cat.ID, cat.Name, cat.ParentID, cat.CreatedBy, cat.CreatedAt, cat.UpdatedAt).Scan(&cat.CreatedAt, &cat.UpdatedAt)
	if err != nil {
		if isUniqueViolation(err) {
			return invdomain.ItemCategory{}, invdomain.NewConflictError("category_duplicated", "category name already exists")
		}
		return invdomain.ItemCategory{}, fmt.Errorf("insert item_category: %w", err)
	}
	return cat, nil
}

func (r *CatalogRepository) ListCategories(ctx context.Context) ([]invdomain.ItemCategory, error) {
	db := dbFromCtx(ctx, r.pool)
	rows, err := db.Query(ctx, `SELECT id, name, parent_id, created_by, created_at, updated_at FROM item_categories ORDER BY name ASC`)
	if err != nil {
		return nil, fmt.Errorf("list item_categories: %w", err)
	}
	defer rows.Close()

	out := make([]invdomain.ItemCategory, 0)
	for rows.Next() {
		var c invdomain.ItemCategory
		if err := rows.Scan(&c.ID, &c.Name, &c.ParentID, &c.CreatedBy, &c.CreatedAt, &c.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan item_category: %w", err)
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

func (r *CatalogRepository) CreateUnit(ctx context.Context, u invdomain.UnitOfMeasure) (invdomain.UnitOfMeasure, error) {
	db := dbFromCtx(ctx, r.pool)
	err := db.QueryRow(ctx, `
		INSERT INTO units_of_measure (id, code, name, allows_decimals, created_by, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		RETURNING created_at, updated_at
	`, u.ID, u.Code, u.Name, u.AllowsDecimals, u.CreatedBy, u.CreatedAt, u.UpdatedAt).Scan(&u.CreatedAt, &u.UpdatedAt)
	if err != nil {
		if isUniqueViolation(err) {
			return invdomain.UnitOfMeasure{}, invdomain.NewConflictError("unit_duplicated", "unit code already exists")
		}
		return invdomain.UnitOfMeasure{}, fmt.Errorf("insert unit_of_measure: %w", err)
	}
	return u, nil
}

func (r *CatalogRepository) GetUnit(ctx context.Context, id string) (invdomain.UnitOfMeasure, error) {
	db := dbFromCtx(ctx, r.pool)
	var u invdomain.UnitOfMeasure
	err := db.QueryRow(ctx, `
		SELECT id, code, name, allows_decimals, created_by, created_at, updated_at
		FROM units_of_measure WHERE id = $1
	`, id).Scan(&u.ID, &u.Code, &u.Name, &u.AllowsDecimals, &u.CreatedBy, &u.CreatedAt, &u.UpdatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return invdomain.UnitOfMeasure{}, invdomain.NewNotFoundError("unit_not_found", "unit of measure not found")
		}
		return invdomain.UnitOfMeasure{}, fmt.Errorf("get unit_of_measure: %w", err)
	}
	return u, nil
}

func (r *CatalogRepository) ListUnits(ctx context.Context) ([]invdomain.UnitOfMeasure, error) {
	db := dbFromCtx(ctx, r.pool)
	rows, err := db.Query(ctx, `SELECT id, code, name, allows_decimals, created_by, created_at, updated_at FROM units_of_measure ORDER BY code ASC`)
	if err != nil {
		return nil, fmt.Errorf("list units_of_measure: %w", err)
	}
	defer rows.Close()

	out := make([]invdomain.UnitOfMeasure, 0)
	for rows.Next() {
		var u invdomain.UnitOfMeasure
		if err := rows.Scan(&u.ID, &u.Code, &u.Name, &u.AllowsDecimals, &u.CreatedBy, &u.CreatedAt, &u.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan unit_of_measure: %w", err)
		}
		out = append(out, u)
	}
	return out, rows.Err()
}

func (r *CatalogRepository) CreateItem(ctx context.Context, item invdomain.Item) (invdomain.Item, error) {
	db := dbFromCtx(ctx, r.pool)
	err := db.QueryRow(ctx, `
		INSERT INTO items (
			id, sku, name, category_id, unit_id, kind, tracking, min_stock, reorder_point, is_active, created_by, created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::numeric, $9::numeric, $10, $11, $12, $13)
		RETURNING created_at, updated_at
	`,
		item.ID, item.SKU, item.Name, item.CategoryID, item.UnitID,
		string(item.Kind), string(item.Tracking), item.MinStock.SQLString(), item.ReorderPoint.SQLString(),
		item.IsActive, item.CreatedBy, item.CreatedAt, item.UpdatedAt,
	).Scan(&item.CreatedAt, &item.UpdatedAt)
	if err != nil {
		if isUniqueViolation(err) {
			return invdomain.Item{}, invdomain.NewConflictError("sku_duplicated", "sku already exists")
		}
		if isForeignKeyViolation(err) {
			return invdomain.Item{}, invdomain.NewValidationProblem("invalid_reference", "category_id or unit_id does not exist")
		}
		return invdomain.Item{}, fmt.Errorf("insert item: %w", err)
	}
	return item, nil
}

func (r *CatalogRepository) UpdateItem(ctx context.Context, item invdomain.Item) (invdomain.Item, error) {
	db := dbFromCtx(ctx, r.pool)
	err := db.QueryRow(ctx, `
		UPDATE items
		SET name = $2,
		    category_id = $3,
		    unit_id = $4,
		    kind = $5,
		    tracking = $6,
		    min_stock = $7::numeric,
		    reorder_point = $8::numeric,
		    is_active = $9,
		    updated_at = now()
		WHERE id = $1
		RETURNING updated_at
	`,
		item.ID, item.Name, item.CategoryID, item.UnitID, string(item.Kind), string(item.Tracking),
		item.MinStock.SQLString(), item.ReorderPoint.SQLString(), item.IsActive,
	).Scan(&item.UpdatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return invdomain.Item{}, invdomain.NewNotFoundError("item_not_found", "item not found")
		}
		if isForeignKeyViolation(err) {
			return invdomain.Item{}, invdomain.NewValidationProblem("invalid_reference", "category_id or unit_id does not exist")
		}
		return invdomain.Item{}, fmt.Errorf("update item: %w", err)
	}
	return item, nil
}

func scanItem(row pgx.Row) (invdomain.Item, error) {
	var item invdomain.Item
	var kindStr, trackStr, minStr, reorderStr string
	err := row.Scan(
		&item.ID, &item.SKU, &item.Name, &item.CategoryID, &item.UnitID,
		&kindStr, &trackStr, &minStr, &reorderStr, &item.IsActive,
		&item.CreatedBy, &item.CreatedAt, &item.UpdatedAt,
	)
	if err != nil {
		return invdomain.Item{}, err
	}
	item.Kind = invdomain.ItemKind(kindStr)
	item.Tracking = invdomain.ItemTracking(trackStr)
	if q, err := invdomain.ParseQuantity(minStr); err == nil {
		item.MinStock = q
	}
	if q, err := invdomain.ParseQuantity(reorderStr); err == nil {
		item.ReorderPoint = q
	}
	return item, nil
}

func (r *CatalogRepository) GetItem(ctx context.Context, id string) (invdomain.Item, error) {
	db := dbFromCtx(ctx, r.pool)
	item, err := scanItem(db.QueryRow(ctx, `
		SELECT id, sku, name, category_id, unit_id, kind, tracking, min_stock::text, reorder_point::text, is_active, created_by, created_at, updated_at
		FROM items WHERE id = $1
	`, id))
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return invdomain.Item{}, invdomain.NewNotFoundError("item_not_found", "item not found")
		}
		return invdomain.Item{}, fmt.Errorf("get item: %w", err)
	}
	return item, nil
}

func (r *CatalogRepository) ListItems(ctx context.Context) ([]invdomain.Item, error) {
	db := dbFromCtx(ctx, r.pool)
	rows, err := db.Query(ctx, `
		SELECT id, sku, name, category_id, unit_id, kind, tracking, min_stock::text, reorder_point::text, is_active, created_by, created_at, updated_at
		FROM items ORDER BY name ASC
	`)
	if err != nil {
		return nil, fmt.Errorf("list items: %w", err)
	}
	defer rows.Close()

	out := make([]invdomain.Item, 0)
	for rows.Next() {
		item, err := scanItem(rows)
		if err != nil {
			return nil, fmt.Errorf("scan item: %w", err)
		}
		out = append(out, item)
	}
	return out, rows.Err()
}

func (r *CatalogRepository) CreateSupplier(ctx context.Context, s invdomain.Supplier) (invdomain.Supplier, error) {
	db := dbFromCtx(ctx, r.pool)
	err := db.QueryRow(ctx, `
		INSERT INTO suppliers (id, name, tax_id, phone, email, status, created_by, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		RETURNING created_at, updated_at
	`, s.ID, s.Name, s.TaxID, s.Phone, s.Email, s.Status, s.CreatedBy, s.CreatedAt, s.UpdatedAt).Scan(&s.CreatedAt, &s.UpdatedAt)
	if err != nil {
		return invdomain.Supplier{}, fmt.Errorf("insert supplier: %w", err)
	}
	return s, nil
}

func (r *CatalogRepository) GetSupplier(ctx context.Context, id string) (invdomain.Supplier, error) {
	db := dbFromCtx(ctx, r.pool)
	var s invdomain.Supplier
	err := db.QueryRow(ctx, `
		SELECT id, name, tax_id, phone, email, status, created_by, created_at, updated_at
		FROM suppliers WHERE id = $1
	`, id).Scan(&s.ID, &s.Name, &s.TaxID, &s.Phone, &s.Email, &s.Status, &s.CreatedBy, &s.CreatedAt, &s.UpdatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return invdomain.Supplier{}, invdomain.NewNotFoundError("supplier_not_found", "supplier not found")
		}
		return invdomain.Supplier{}, fmt.Errorf("get supplier: %w", err)
	}
	return s, nil
}

func (r *CatalogRepository) ListSuppliers(ctx context.Context) ([]invdomain.Supplier, error) {
	db := dbFromCtx(ctx, r.pool)
	rows, err := db.Query(ctx, `
		SELECT id, name, tax_id, phone, email, status, created_by, created_at, updated_at
		FROM suppliers ORDER BY name ASC
	`)
	if err != nil {
		return nil, fmt.Errorf("list suppliers: %w", err)
	}
	defer rows.Close()

	out := make([]invdomain.Supplier, 0)
	for rows.Next() {
		var s invdomain.Supplier
		if err := rows.Scan(&s.ID, &s.Name, &s.TaxID, &s.Phone, &s.Email, &s.Status, &s.CreatedBy, &s.CreatedAt, &s.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan supplier: %w", err)
		}
		out = append(out, s)
	}
	return out, rows.Err()
}
