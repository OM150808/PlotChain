use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, Address, Env, String,
};

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum UserStatus {
    Pending = 0,
    Verified = 1,
    Rejected = 2,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum UserRole {
    Buyer = 0,
    Seller = 1,
    Inspector = 2,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum LandStatus {
    Available = 0,
    PendingApproval = 1,
    Sold = 2,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct UserProfile {
    pub status: UserStatus,
    pub role: UserRole,
    pub name: String,
    pub contact: String,
    pub ipfs_hash: String,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct LandRecord {
    pub land_id: u32,
    pub current_owner: Address,
    pub cost: i128,
    pub ipfs_hash: String,
    pub status: LandStatus,
    pub pending_buyer: Option<Address>,
}

#[contracttype]
pub enum DataKey {
    Inspector,
    LandIdCounter,
    UserProfile(Address),
    LandRecord(u32),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum ContractError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    NotInspector = 3,
    NotVerifiedSeller = 4,
    NotVerifiedBuyer = 5,
    UserNotFound = 6,
    LandNotFound = 7,
    InvalidRole = 8,
    NotAvailable = 9,
    NotPendingApproval = 10,
    NoPendingBuyer = 11,
}

#[contract]
pub struct LandRegistrationContract;

#[contractimpl]
impl LandRegistrationContract {
    /// Initializes the system with the Land Inspector admin address.
    pub fn initialize(env: Env, inspector: Address) -> Result<(), ContractError> {
        if env.storage().instance().has(&DataKey::Inspector) {
            return Err(ContractError::AlreadyInitialized);
        }

        env.storage().instance().set(&DataKey::Inspector, &inspector);
        env.storage().instance().set(&DataKey::LandIdCounter, &0u32);

        // Also register the inspector automatically as verified
        let name = String::from_str(&env, "Inspector Admin");
        let contact = String::from_str(&env, "admin@landreg.gov");
        let ipfs_hash = String::from_str(&env, "QmInspectorDocumentationHash");

        let profile = UserProfile {
            status: UserStatus::Verified,
            role: UserRole::Inspector,
            name,
            contact,
            ipfs_hash,
        };

        env.storage()
            .persistent()
            .set(&DataKey::UserProfile(inspector), &profile);

        Ok(())
    }

    /// Registers a new user profile.
    pub fn register_user(
        env: Env,
        user: Address,
        name: String,
        role: u32,
        ipfs_hash: String,
    ) -> Result<(), ContractError> {
        user.require_auth();

        let user_role = match role {
            0 => UserRole::Buyer,
            1 => UserRole::Seller,
            2 => UserRole::Inspector,
            _ => return Err(ContractError::InvalidRole),
        };

        let contact = String::from_str(&env, ""); // default empty contact

        let profile = UserProfile {
            status: UserStatus::Pending,
            role: user_role,
            name,
            contact,
            ipfs_hash,
        };

        env.storage()
            .persistent()
            .set(&DataKey::UserProfile(user), &profile);

        Ok(())
    }

    /// Verifies or rejects a user profile. Restricted to Land Inspector only.
    pub fn verify_user(env: Env, user: Address, approved: bool) -> Result<(), ContractError> {
        let inspector = Self::get_inspector(&env)?;
        inspector.require_auth();

        let user_key = DataKey::UserProfile(user.clone());
        let mut profile: UserProfile = env
            .storage()
            .persistent()
            .get(&user_key)
            .ok_or(ContractError::UserNotFound)?;

        profile.status = if approved {
            UserStatus::Verified
        } else {
            UserStatus::Rejected
        };

        env.storage().persistent().set(&user_key, &profile);

        Ok(())
    }

    /// Adds a new land record. Restricted to verified Sellers.
    pub fn add_land(
        env: Env,
        seller: Address,
        cost: i128,
        ipfs_hash: String,
    ) -> Result<u32, ContractError> {
        seller.require_auth();

        let seller_profile: UserProfile = env
            .storage()
            .persistent()
            .get(&DataKey::UserProfile(seller.clone()))
            .ok_or(ContractError::UserNotFound)?;

        if seller_profile.role != UserRole::Seller || seller_profile.status != UserStatus::Verified {
            return Err(ContractError::NotVerifiedSeller);
        }

        let mut next_id: u32 = env
            .storage()
            .instance()
            .get(&DataKey::LandIdCounter)
            .ok_or(ContractError::NotInitialized)?;

        next_id += 1;
        env.storage().instance().set(&DataKey::LandIdCounter, &next_id);

        let land = LandRecord {
            land_id: next_id,
            current_owner: seller,
            cost,
            ipfs_hash,
            status: LandStatus::Available,
            pending_buyer: None,
        };

        env.storage()
            .persistent()
            .set(&DataKey::LandRecord(next_id), &land);

        Ok(next_id)
    }

    /// Requests purchase of a land record. Restricted to verified Buyers.
    pub fn request_land_purchase(env: Env, buyer: Address, land_id: u32) -> Result<(), ContractError> {
        buyer.require_auth();

        let buyer_profile: UserProfile = env
            .storage()
            .persistent()
            .get(&DataKey::UserProfile(buyer.clone()))
            .ok_or(ContractError::UserNotFound)?;

        if buyer_profile.role != UserRole::Buyer || buyer_profile.status != UserStatus::Verified {
            return Err(ContractError::NotVerifiedBuyer);
        }

        let land_key = DataKey::LandRecord(land_id);
        let mut land: LandRecord = env
            .storage()
            .persistent()
            .get(&land_key)
            .ok_or(ContractError::LandNotFound)?;

        if land.status != LandStatus::Available {
            return Err(ContractError::NotAvailable);
        }

        land.status = LandStatus::PendingApproval;
        land.pending_buyer = Some(buyer);

        env.storage().persistent().set(&land_key, &land);

        Ok(())
    }

    /// Approves the transfer of land to the pending buyer. Restrict to Inspector only.
    pub fn approve_transfer(env: Env, inspector: Address, land_id: u32) -> Result<(), ContractError> {
        inspector.require_auth();

        let stored_inspector = Self::get_inspector(&env)?;
        if inspector != stored_inspector {
            return Err(ContractError::NotInspector);
        }

        let land_key = DataKey::LandRecord(land_id);
        let mut land: LandRecord = env
            .storage()
            .persistent()
            .get(&land_key)
            .ok_or(ContractError::LandNotFound)?;

        if land.status != LandStatus::PendingApproval {
            return Err(ContractError::NotPendingApproval);
        }

        let buyer = land
            .pending_buyer
            .clone()
            .ok_or(ContractError::NoPendingBuyer)?;
        let old_owner = land.current_owner.clone();

        land.current_owner = buyer.clone();
        land.status = LandStatus::Sold;
        land.pending_buyer = None;

        env.storage().persistent().set(&land_key, &land);

        // Emit Soroban Contract Event
        env.events().publish(
            (symbol_short!("transfer"), land_id),
            (old_owner, buyer),
        );

        Ok(())
    }

    /// Helper to get user profile.
    pub fn get_user_profile(env: Env, user: Address) -> Option<UserProfile> {
        env.storage().persistent().get(&DataKey::UserProfile(user))
    }

    /// Helper to get land record.
    pub fn get_land_record(env: Env, land_id: u32) -> Option<LandRecord> {
        env.storage().persistent().get(&DataKey::LandRecord(land_id))
    }

    /// Helper to get the inspector address.
    fn get_inspector(env: &Env) -> Result<Address, ContractError> {
        env.storage()
            .instance()
            .get(&DataKey::Inspector)
            .ok_or(ContractError::NotInitialized)
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::Env;
    use soroban_sdk::testutils::Address as _;

    #[test]
    fn test_full_land_registration_flow() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register_contract(None, LandRegistrationContract);
        let client = LandRegistrationContractClient::new(&env, &contract_id);

        let inspector = Address::generate(&env);
        let seller = Address::generate(&env);
        let buyer = Address::generate(&env);

        // 1. Initialize
        client.initialize(&inspector);

        // 2. Register Seller
        let seller_name = String::from_str(&env, "Alice Seller");
        let seller_ipfs = String::from_str(&env, "QmSellerDocs");
        client.register_user(&seller, &seller_name, &1u32, &seller_ipfs);

        // Verify registration is pending
        let seller_profile = client.get_user_profile(&seller).unwrap();
        assert_eq!(seller_profile.status, UserStatus::Pending);
        assert_eq!(seller_profile.role, UserRole::Seller);

        // 3. Verify Seller
        client.verify_user(&seller, &true);
        let seller_profile_updated = client.get_user_profile(&seller).unwrap();
        assert_eq!(seller_profile_updated.status, UserStatus::Verified);

        // 4. Register Buyer
        let buyer_name = String::from_str(&env, "Bob Buyer");
        let buyer_ipfs = String::from_str(&env, "QmBuyerDocs");
        client.register_user(&buyer, &buyer_name, &0u32, &buyer_ipfs);

        // Verify registration is pending
        let buyer_profile = client.get_user_profile(&buyer).unwrap();
        assert_eq!(buyer_profile.status, UserStatus::Pending);
        assert_eq!(buyer_profile.role, UserRole::Buyer);

        // 5. Verify Buyer
        client.verify_user(&buyer, &true);
        let buyer_profile_updated = client.get_user_profile(&buyer).unwrap();
        assert_eq!(buyer_profile_updated.status, UserStatus::Verified);

        // 6. Add Land
        let land_cost = 100_000i128;
        let land_ipfs = String::from_str(&env, "QmLandTitleDocs");
        let land_id = client.add_land(&seller, &land_cost, &land_ipfs);
        assert_eq!(land_id, 1);

        let land_record = client.get_land_record(&land_id).unwrap();
        assert_eq!(land_record.current_owner, seller);
        assert_eq!(land_record.cost, land_cost);
        assert_eq!(land_record.status, LandStatus::Available);

        // 7. Request Purchase
        client.request_land_purchase(&buyer, &land_id);
        let land_record_requested = client.get_land_record(&land_id).unwrap();
        assert_eq!(land_record_requested.status, LandStatus::PendingApproval);
        assert_eq!(land_record_requested.pending_buyer, Some(buyer.clone()));

        // 8. Approve Transfer
        client.approve_transfer(&inspector, &land_id);

        // 9. Verify Ownership Transfer
        let land_record_final = client.get_land_record(&land_id).unwrap();
        assert_eq!(land_record_final.current_owner, buyer);
        assert_eq!(land_record_final.status, LandStatus::Sold);
        assert_eq!(land_record_final.pending_buyer, None);
    }
}
