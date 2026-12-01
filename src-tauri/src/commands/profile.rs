use chrono::Utc;
use sqlx::query_as;
use tauri::State;
use uuid::Uuid;

use crate::{
    db,
    domain::{clean, decode_logo, BusinessProfile, BusinessProfileInput, BusinessProfileRow},
    error::AppResult,
    state::AppState,
};

fn empty_profile() -> BusinessProfile {
    BusinessProfile {
        id: Uuid::nil(),
        name: String::new(),
        address_line1: None,
        address_line2: None,
        city: None,
        region: None,
        postal_code: None,
        country: None,
        phone: None,
        email: None,
        website: None,
        logo_data_url: None,
        default_terms: None,
        created_at: Utc::now(),
        updated_at: Utc::now(),
    }
}

#[tauri::command]
pub async fn get_business_profile(state: State<'_, AppState>) -> AppResult<BusinessProfile> {
    let pool = db::pool(state.inner())?;
    let row: Option<BusinessProfileRow> =
        query_as::<_, BusinessProfileRow>("SELECT * FROM business_profile LIMIT 1")
            .fetch_optional(&pool)
            .await?;
    Ok(row.map(Into::into).unwrap_or_else(empty_profile))
}

#[tauri::command]
pub async fn save_business_profile(
    input: BusinessProfileInput,
    state: State<'_, AppState>,
) -> AppResult<BusinessProfile> {
    let pool = db::pool(state.inner())?;
    let name = input.name.trim();
    if name.is_empty() {
        return Err(crate::error::AppError::Other(
            "Business name is required".into(),
        ));
    }

    let address_line1 = clean(input.address_line1);
    let address_line2 = clean(input.address_line2);
    let city = clean(input.city);
    let region = clean(input.region);
    let postal_code = clean(input.postal_code);
    let country = clean(input.country);
    let phone = clean(input.phone);
    let email = clean(input.email);
    let website = clean(input.website);
    let default_terms = clean(input.default_terms);
    let logo_png = decode_logo(input.logo_data_url)?;

    let existing: Option<Uuid> =
        sqlx::query_scalar("SELECT id FROM business_profile LIMIT 1")
            .fetch_optional(&pool)
            .await?;

    let row: BusinessProfileRow = if let Some(id) = existing {
        query_as::<_, BusinessProfileRow>(
            "UPDATE business_profile SET
                name = $2, address_line1 = $3, address_line2 = $4, city = $5,
                region = $6, postal_code = $7, country = $8, phone = $9,
                email = $10, website = $11, default_terms = $12, logo_png = $13,
                updated_at = now()
             WHERE id = $1 RETURNING *",
        )
        .bind(id)
        .bind(name)
        .bind(address_line1)
        .bind(address_line2)
        .bind(city)
        .bind(region)
        .bind(postal_code)
        .bind(country)
        .bind(phone)
        .bind(email)
        .bind(website)
        .bind(default_terms)
        .bind(logo_png)
        .fetch_one(&pool)
        .await?
    } else {
        query_as::<_, BusinessProfileRow>(
            "INSERT INTO business_profile (
                name, address_line1, address_line2, city, region, postal_code,
                country, phone, email, website, default_terms, logo_png
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *",
        )
        .bind(name)
        .bind(address_line1)
        .bind(address_line2)
        .bind(city)
        .bind(region)
        .bind(postal_code)
        .bind(country)
        .bind(phone)
        .bind(email)
        .bind(website)
        .bind(default_terms)
        .bind(logo_png)
        .fetch_one(&pool)
        .await?
    };

    Ok(row.into())
}
